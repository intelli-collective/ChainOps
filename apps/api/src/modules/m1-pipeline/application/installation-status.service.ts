// Reads an organization's GitHub connection for the Integrations screen (M1.1.F01, ADR-026 r11).
import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import {
  type CallContext,
  type ConnectionStatus,
  m5,
  type OrganizationId,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { GithubSetupService } from "./github-setup.service.js";
import { InstallationTokenService, signAppJwt } from "./installation-token.service.js";

const GITHUB_TIMEOUT_MS = 5_000;

/** What GitHub answers now. `removed`: uninstalled. `suspended`: paused on GitHub. */
export type GitHubLiveAccess =
  | { readonly kind: "granted"; readonly manageUrl: string | null }
  | { readonly kind: "suspended"; readonly manageUrl: string | null }
  | { readonly kind: "removed" };

export interface GitHubInstallationProbe {
  /** Throws UnavailableError when GitHub gives no clear answer. */
  probe(appJwt: string, githubInstallationId: bigint): Promise<GitHubLiveAccess>;
  /** Throws UnavailableError when GitHub does not answer with a count. */
  countRepositories(installationToken: string): Promise<number>;
}

export const GITHUB_INSTALLATION_PROBE: unique symbol = Symbol.for(
  "chainops.m1.GITHUB_INSTALLATION_PROBE",
);

function githubUrlOrNull(value: unknown): string | null {
  return typeof value === "string" && value.startsWith("https://github.com/") ? value : null;
}

@Injectable()
export class FetchGitHubInstallationProbe implements GitHubInstallationProbe {
  async probe(appJwt: string, githubInstallationId: bigint): Promise<GitHubLiveAccess> {
    const base = `https://api.github.com/app/installations/${githubInstallationId}`;
    const response = await this.call(base, appJwt);
    if (response.status === 404) return { kind: "removed" };
    if (!response.ok) throw new UnavailableError("github");
    const data = await this.json<{ html_url?: unknown; suspended_at?: unknown }>(response);
    const manageUrl = githubUrlOrNull(data.html_url);
    if (data.suspended_at) return { kind: "suspended", manageUrl };
    return { kind: "granted", manageUrl };
  }

  async countRepositories(installationToken: string): Promise<number> {
    const response = await this.call(
      "https://api.github.com/installation/repositories?per_page=1",
      installationToken,
    );
    if (!response.ok) throw new UnavailableError("github");
    const { total_count: total } = await this.json<{ total_count?: unknown }>(response);
    if (typeof total !== "number") throw new UnavailableError("github");
    return total;
  }

  private async call(url: string, bearer: string): Promise<Response> {
    try {
      return await fetch(url, {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${bearer}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
      });
    } catch {
      throw new UnavailableError("github");
    }
  }

  private async json<T>(response: Response): Promise<T> {
    try {
      return (await response.json()) as T;
    } catch {
      throw new UnavailableError("github");
    }
  }
}

export interface InstallationStatusResult {
  /** Stored status. Only webhooks, connection tests and preflight change it (ADR-026 r11.4). */
  readonly status: ConnectionStatus | "not_connected";
  readonly accountLogin: string | null;
  /** Live answer from GitHub; null when nothing is connected. `unknown`: GitHub gave no answer. */
  readonly liveAccess: GitHubLiveAccess["kind"] | "unknown" | null;
  readonly grantedRepositoryCount: number | null;
  /** Only for callers with `org.github.manage` (Permission-Catalogue row 3). */
  readonly manageUrl: string | null;
  readonly canManage: boolean;
}

@Injectable()
export class InstallationStatusService {
  private readonly logger = new Logger(InstallationStatusService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly repo: GithubRepositoriesRepository,
    private readonly setup: GithubSetupService,
    private readonly tokens: InstallationTokenService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Optional()
    @Inject(GITHUB_INSTALLATION_PROBE)
    private readonly github: GitHubInstallationProbe = new FetchGitHubInstallationProbe(),
  ) {}

  async getForOrganization(
    ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<InstallationStatusResult> {
    if (ctx.actor.kind !== "user") throw new ForbiddenError("ROLE_INSUFFICIENT");
    const resource = { type: "organization", id: organizationId, organizationId } as const;
    await this.permissions.assertCan(ctx, "org.view", resource);
    const canManage = (await this.permissions.can(ctx, "org.github.manage", resource)).allowed;

    const installation = await this.db.withTransaction((tx) =>
      this.repo.findActiveInstallationForOrgInTx(tx, organizationId),
    );
    if (!installation) {
      return {
        status: "not_connected",
        accountLogin: null,
        liveAccess: null,
        grantedRepositoryCount: null,
        manageUrl: null,
        canManage,
      };
    }

    // Outside any transaction (BE-12). The answer is shown, never stored: #159 owns the change.
    const live = await this.probe(installation.githubInstallationId);
    return {
      status: installation.status,
      accountLogin: installation.githubAccountLogin,
      liveAccess: live?.kind ?? "unknown",
      grantedRepositoryCount:
        live?.kind === "granted"
          ? await this.countRepositories(installation.githubInstallationId)
          : null,
      manageUrl: canManage && live && live.kind !== "removed" ? live.manageUrl : null,
      canManage,
    };
  }

  /** The count is extra information: a failure here must not hide a working connection. */
  private async countRepositories(githubInstallationId: bigint): Promise<number | null> {
    try {
      const { token } = await this.tokens.getApiToken(githubInstallationId);
      return await this.github.countRepositories(token);
    } catch {
      this.tokens.forgetApiToken(githubInstallationId);
      return null;
    }
  }

  private async probe(githubInstallationId: bigint): Promise<GitHubLiveAccess | undefined> {
    try {
      const creds = await this.setup.getCredentials();
      if (!creds) return undefined;
      return await this.github.probe(
        signAppJwt(creds.appId, creds.privateKey),
        githubInstallationId,
      );
    } catch {
      // No error details: they could carry key or token text (ADR-018 rule 4.4).
      this.logger.warn({ event: "github.installation_probe_failed" });
      return undefined;
    }
  }
}
