// GitHub App install start, callback linking, and installation token minting (ADR-018 §1, §4).
import { Inject, Injectable, Optional } from "@nestjs/common";
import {
  type CallContext,
  type GitHubInstallationId,
  type GithubRepoAccess,
  m5,
  type OrganizationId,
  type Result,
  type UserId,
} from "@chainops/contracts";
import { createHash, randomBytes } from "node:crypto";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { GithubInstallationsRepository } from "../infra/github-installations.repository.js";
import { githubFetch, githubJson } from "../infra/github/github-http-client.js";
import { GithubSetupService } from "./github-setup.service.js";
import { GitHubSyncService, type GitHubSnapshot } from "./github-sync.service.js";

const INSTALL_STATE_BYTES = 32;
const INSTALL_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes (ADR-018 rule 1.2)

export interface GitHubInstallationAccess {
  readonly githubInstallationId: bigint;
  readonly accountLogin: string;
  readonly repoAccess: GithubRepoAccess;
}

export interface GitHubOAuthClient {
  exchangeOAuthCode(input: {
    readonly clientId: string;
    readonly clientSecret: string;
    readonly code: string;
  }): Promise<string>;
  /** This App's installations that the GitHub user can access. */
  listInstallations(userAccessToken: string): Promise<ReadonlyArray<GitHubInstallationAccess>>;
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
    const response = await githubFetch("https://github.com/login/oauth/access_token", {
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
    if (!response.ok) throw new UnavailableError("github");
    const data = await githubJson<{ access_token?: string }>(response);
    if (!data.access_token) throw new UnavailableError("github");
    return data.access_token;
  }

  async listInstallations(
    userAccessToken: string,
  ): Promise<ReadonlyArray<GitHubInstallationAccess>> {
    // ASSUMPTION: GitHub REST endpoint GET /user/installations lists installations accessible to
    // the OAuth user; for >100 installations, add pagination if needed.
    const response = await githubFetch("https://api.github.com/user/installations?per_page=100", {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${userAccessToken}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!response.ok) throw new UnavailableError("github");
    const data = await githubJson<{
      installations?: ReadonlyArray<{
        id: number;
        account?: { login?: string };
        repository_selection?: string;
      }>;
    }>(response);
    return (data.installations ?? []).map((item) => ({
      githubInstallationId: BigInt(item.id),
      accountLogin: item.account?.login ?? "unknown",
      repoAccess: item.repository_selection === "all" ? "all" : "selected",
    }));
  }
}

export interface InstallStartResult {
  /** GitHub's authorize page. It returns to ChainOps even when the App is already installed. */
  readonly githubUrl: string;
  readonly expiresAt: string;
}

export interface InstallConnected {
  readonly outcome: "connected";
  readonly installationId: string;
  readonly githubInstallationId: string;
  readonly accountLogin: string;
  readonly repoAccess: GithubRepoAccess;
}

export type InstallCallbackResult =
  | InstallConnected
  /** The App is on none of the user's GitHub accounts: send the browser to its install page. */
  | { readonly outcome: "install_required"; readonly githubUrl: string }
  /** Nothing is linked yet. The user picks one and starts again with its ID. */
  | {
      readonly outcome: "choose";
      readonly installations: ReadonlyArray<{
        readonly githubInstallationId: string;
        readonly accountLogin: string;
      }>;
    };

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
    private readonly repositories: GithubRepositoriesRepository,
    private readonly sync: GitHubSyncService,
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
    if (!creds?.appSlug || !creds.clientId) {
      return fail("ineligible", "M1_GITHUB_NOT_CONNECTED", "GitHub App is not configured yet.");
    }

    const { state, expiresAt } = await this.createState(
      ctx.actor.userId,
      sessionId,
      organizationId,
    );
    // No redirect_uri: GitHub uses the App's first callback URL, which is /setup.
    const query = new URLSearchParams({ client_id: creds.clientId, state });
    return ok({
      githubUrl: `https://github.com/login/oauth/authorize?${query.toString()}`,
      expiresAt: expiresAt.toISOString(),
    });
  }

  private hasLinkedRepositories(organizationId: OrganizationId): Promise<boolean> {
    return this.db.withTransaction(async (tx) => {
      const current = await this.repositories.findActiveInstallationForOrgInTx(tx, organizationId);
      if (!current) return false;
      const linked = await this.repositories.listByInstallationInTx(
        tx,
        current.id as GitHubInstallationId,
      );
      return linked.length > 0;
    });
  }

  /** Single-use, bound to this user, session and organization, 10 minutes (ADR-018 rule 1.2). */
  private async createState(
    userId: UserId,
    sessionId: string,
    organizationId: OrganizationId,
  ): Promise<{ readonly state: string; readonly expiresAt: Date }> {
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

    return { state, expiresAt };
  }

  async handleCallback(
    ctx: CallContext,
    sessionId: string,
    organizationId: OrganizationId,
    input: {
      readonly code: string;
      /** Absent when the user authorized without choosing an installation. */
      readonly githubInstallationId?: bigint;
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
    if (!creds?.clientId || !creds.clientSecret || !creds.appSlug) {
      return fail("ineligible", "M1_GITHUB_NOT_CONNECTED", "GitHub App is not configured yet.");
    }

    // All GitHub HTTP calls happen before the database transaction (BE-12).
    // User access token is used only for this check and never stored or logged (ADR-018 rule 1.4).
    const userAccessToken = await this.oauthClient.exchangeOAuthCode({
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
      code: input.code,
    });
    const installations = await this.oauthClient.listInstallations(userAccessToken);
    if (input.githubInstallationId === undefined && installations.length === 0) {
      const next = await this.createState(userId, sessionId, organizationId);
      return ok({
        outcome: "install_required",
        githubUrl: `https://github.com/apps/${encodeURIComponent(creds.appSlug)}/installations/new?state=${encodeURIComponent(next.state)}`,
      });
    }
    if (input.githubInstallationId === undefined && installations.length > 1) {
      return ok({
        outcome: "choose",
        installations: installations.map((item) => ({
          githubInstallationId: String(item.githubInstallationId),
          accountLogin: item.accountLogin,
        })),
      });
    }
    // An ID from the browser counts only if GitHub lists it for this user (ADR-018 rule 1.1).
    const access =
      input.githubInstallationId === undefined
        ? installations[0]
        : installations.find((item) => item.githubInstallationId === input.githubInstallationId);
    if (!access) {
      return fail(
        "denied",
        "M1_INSTALLATION_NOT_ACCESSIBLE",
        "We couldn't confirm access to that GitHub installation.",
      );
    }

    // A reconnect must also bring back the repositories that projects already use. Read them from
    // GitHub first (BE-12); a first connect has none and needs no call.
    let snapshot: GitHubSnapshot | undefined;
    if (await this.hasLinkedRepositories(organizationId)) {
      snapshot = await this.sync.readSnapshot(access.githubInstallationId);
    }

    const txResult = await this.db.withTransaction(async (tx) => {
      const existing = await this.repo.findActiveByGithubIdInTx(tx, access.githubInstallationId);
      if (existing && existing.organizationId !== organizationId) {
        return { kind: "already_linked" as const };
      }

      const row = await this.repo.linkForOrgInTx(tx, {
        organizationId,
        githubInstallationId: access.githubInstallationId,
        githubAccountLogin: access.accountLogin,
        repoAccess: access.repoAccess,
        connectedByUserId: userId,
      });
      if (!row) {
        return { kind: "already_linked" as const };
      }

      const change = snapshot
        ? await this.sync.applyInTx(tx, ctx, organizationId, row, snapshot)
        : undefined;

      await this.audit.recordInTx(tx, ctx, {
        action: "m1.github.connected",
        resource: { type: "github_installation", id: row.id },
        organizationId,
        details: {
          installationId: String(access.githubInstallationId) as GitHubInstallationId,
          accountLogin: access.accountLogin,
          repositoryIds: change?.reconnected ?? [],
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
      outcome: "connected",
      installationId: txResult.row.id,
      githubInstallationId: String(txResult.row.githubInstallationId),
      accountLogin: txResult.row.githubAccountLogin,
      repoAccess: txResult.row.repoAccess,
    });
  }
}
