// GitHub App install start, callback linking, and installation token minting (ADR-018 §1, §4).
import { Inject, Injectable, Optional } from "@nestjs/common";
import {
  type CallContext,
  type GitHubInstallationId,
  type GithubRepoAccess,
  m5,
  type OrganizationId,
  type Result,
} from "@chainops/contracts";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { GithubInstallationsRepository } from "../infra/github-installations.repository.js";
import { GithubSetupService } from "./github-setup.service.js";

const INSTALL_STATE_BYTES = 32;
const INSTALL_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes (ADR-018 rule 1.2)

export interface GitHubInstallationAccess {
  readonly accountLogin: string;
  readonly repoAccess: GithubRepoAccess;
}

export interface GitHubOAuthClient {
  exchangeOAuthCode(input: {
    readonly clientId: string;
    readonly clientSecret: string;
    readonly code: string;
  }): Promise<string>;
  checkInstallationAccess(
    userAccessToken: string,
    githubInstallationId: bigint,
  ): Promise<GitHubInstallationAccess | null>;
}

export const GITHUB_OAUTH_CLIENT: unique symbol = Symbol.for("chainops.m1.GITHUB_OAUTH_CLIENT");

@Injectable()
export class FetchGitHubOAuthClient implements GitHubOAuthClient {
  async exchangeOAuthCode(input: {
    readonly clientId: string;
    readonly clientSecret: string;
    readonly code: string;
  }): Promise<string> {
    // ASSUMPTION: GitHub OAuth web flow code exchange endpoint. If GitHub Enterprise host is
    // supported later, make the base URL configurable.
    let response: Response;
    try {
      response = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          client_id: input.clientId,
          client_secret: input.clientSecret,
          code: input.code,
        }),
      });
    } catch {
      throw new UnavailableError("github");
    }
    if (!response.ok) throw new UnavailableError("github");
    const data = (await response.json()) as { access_token?: string };
    if (!data.access_token) throw new UnavailableError("github");
    return data.access_token;
  }

  async checkInstallationAccess(
    userAccessToken: string,
    githubInstallationId: bigint,
  ): Promise<GitHubInstallationAccess | null> {
    // ASSUMPTION: GitHub REST endpoint GET /user/installations lists installations accessible to
    // the OAuth user; for >100 installations, add pagination if needed.
    let response: Response;
    try {
      response = await fetch("https://api.github.com/user/installations?per_page=100", {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${userAccessToken}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
      });
    } catch {
      throw new UnavailableError("github");
    }
    if (!response.ok) throw new UnavailableError("github");
    const data = (await response.json()) as {
      installations?: ReadonlyArray<{
        id: number;
        account?: { login?: string };
        repository_selection?: string;
      }>;
    };
    const match = data.installations?.find((item) => BigInt(item.id) === githubInstallationId);
    if (!match) return null;
    return {
      accountLogin: match.account?.login ?? "unknown",
      repoAccess: match.repository_selection === "all" ? "all" : "selected",
    };
  }
}

export interface InstallStartResult {
  readonly installUrl: string;
  readonly expiresAt: string;
}

export interface InstallCallbackResult {
  readonly installationId: string;
  readonly githubInstallationId: string;
  readonly accountLogin: string;
  readonly repoAccess: GithubRepoAccess;
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

@Injectable()
export class InstallationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: GithubInstallationsRepository,
    private readonly setup: GithubSetupService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Optional()
    @Inject(GITHUB_OAUTH_CLIENT)
    private readonly oauthClient: GitHubOAuthClient = new FetchGitHubOAuthClient(),
  ) {}

  async startInstall(
    ctx: CallContext,
    sessionId: string,
    organizationId: OrganizationId,
  ): Promise<Result<InstallStartResult>> {
    if (ctx.actor.kind !== "user") {
      throw new ForbiddenError("ROLE_INSUFFICIENT");
    }
    await this.permissions.assertCan(ctx, "org.github.manage", {
      type: "organization",
      id: organizationId,
      organizationId,
    });

    const creds = await this.setup.getCredentials();
    if (!creds?.appSlug) {
      return fail("ineligible", "M1_GITHUB_NOT_CONNECTED", "GitHub App is not configured yet.");
    }

    const userId = ctx.actor.userId;
    const state = randomBytes(INSTALL_STATE_BYTES).toString("base64url");
    const stateHash = sha256Hex(state);
    const expiresAt = new Date(Date.now() + INSTALL_STATE_TTL_MS);

    await this.db.withTransaction((tx) =>
      this.repo.createStateInTx(tx, {
        organizationId,
        userId,
        sessionId,
        stateHash,
        expiresAt,
      }),
    );

    return ok({
      installUrl: `https://github.com/apps/${encodeURIComponent(creds.appSlug)}/installations/new?state=${encodeURIComponent(state)}`,
      expiresAt: expiresAt.toISOString(),
    });
  }

  async handleCallback(
    ctx: CallContext,
    sessionId: string,
    organizationId: OrganizationId,
    input: {
      readonly code: string;
      readonly githubInstallationId: bigint;
      readonly state: string;
    },
  ): Promise<Result<InstallCallbackResult>> {
    if (ctx.actor.kind !== "user") {
      throw new ForbiddenError("ROLE_INSUFFICIENT");
    }
    await this.permissions.assertCan(ctx, "org.github.manage", {
      type: "organization",
      id: organizationId,
      organizationId,
    });

    const userId = ctx.actor.userId;
    const stateHash = sha256Hex(input.state);
    const now = new Date();

    const consumed = await this.db.withTransaction((tx) =>
      this.repo.consumeStateInTx(tx, {
        stateHash,
        organizationId,
        userId,
        sessionId,
        now,
      }),
    );
    if (!consumed) {
      // ASSUMPTION: invalid/expired/reused/other-session state returns M1_INSTALLATION_NOT_ACCESSIBLE
      // because Error-Codes.md has no separate M1_INSTALL_STATE_INVALID code.
      return fail(
        "denied",
        "M1_INSTALLATION_NOT_ACCESSIBLE",
        "We couldn't confirm access to that GitHub installation.",
      );
    }

    const creds = await this.setup.getCredentials();
    if (!creds?.clientId || !creds.clientSecret) {
      return fail("ineligible", "M1_GITHUB_NOT_CONNECTED", "GitHub App is not configured yet.");
    }

    // All GitHub HTTP calls happen before the database transaction (BE-12).
    // User access token is used only for this check and never stored or logged (ADR-018 rule 1.4).
    const userAccessToken = await this.oauthClient.exchangeOAuthCode({
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      code: input.code,
    });
    const access = await this.oauthClient.checkInstallationAccess(
      userAccessToken,
      input.githubInstallationId,
    );
    if (!access) {
      return fail(
        "denied",
        "M1_INSTALLATION_NOT_ACCESSIBLE",
        "We couldn't confirm access to that GitHub installation.",
      );
    }

    const txResult = await this.db.withTransaction(async (tx) => {
      const existing = await this.repo.findActiveByGithubIdInTx(tx, input.githubInstallationId);
      if (existing && existing.organizationId !== organizationId) {
        return { kind: "already_linked" as const };
      }

      const row = await this.repo.linkForOrgInTx(tx, {
        organizationId,
        githubInstallationId: input.githubInstallationId,
        githubAccountLogin: access.accountLogin,
        repoAccess: access.repoAccess,
        connectedByUserId: userId,
      });
      if (!row) {
        return { kind: "already_linked" as const };
      }

      await this.audit.recordInTx(tx, ctx, {
        action: "m1.github.connected",
        resource: { type: "github_installation", id: row.id },
        organizationId,
        details: {
          installationId: String(input.githubInstallationId) as GitHubInstallationId,
          accountLogin: access.accountLogin,
          repositoryIds: [],
        },
        detailsSchemaVersion: 1,
      });

      return { kind: "ok" as const, row };
    });

    if (txResult.kind === "already_linked") {
      return fail(
        "conflict",
        "M1_INSTALLATION_ALREADY_LINKED",
        "This GitHub installation is already linked to another organization.",
      );
    }

    return ok({
      installationId: txResult.row.id,
      githubInstallationId: String(txResult.row.githubInstallationId),
      accountLogin: txResult.row.githubAccountLogin,
      repoAccess: txResult.row.repoAccess,
    });
  }
}
