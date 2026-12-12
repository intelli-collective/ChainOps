// Lists repositories visible to an organization's GitHub App installation (M1.1.F02, IMP-M1-007).
import { Inject, Injectable, Logger, type LoggerService, Optional } from "@nestjs/common";
import {
  type CallContext,
  type GitHubInstallationId,
  m5,
  type OrganizationId,
  type ProjectId,
  type Result,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { InstallationTokenService } from "./installation-token.service.js";

export interface GitHubInstallationRepo {
  readonly githubRepoId: bigint;
  readonly fullName: string;
  readonly defaultBranch: string;
}

export interface GitHubRepositoriesClient {
  listInstallationRepositories(
    installationToken: string,
  ): Promise<ReadonlyArray<GitHubInstallationRepo>>;
  hasBranch(installationToken: string, fullName: string, branch: string): Promise<boolean>;
}

export const GITHUB_REPOSITORIES_CLIENT: unique symbol = Symbol.for(
  "chainops.m1.GITHUB_REPOSITORIES_CLIENT",
);
export const GITHUB_REPOSITORIES_LOGGER: unique symbol = Symbol.for(
  "chainops.m1.GITHUB_REPOSITORIES_LOGGER",
);

export class GitHubInstallationRevokedError extends Error {
  constructor() {
    super("GitHub installation token rejected");
    this.name = "GitHubInstallationRevokedError";
  }
}

@Injectable()
export class FetchGitHubRepositoriesClient implements GitHubRepositoriesClient {
  async listInstallationRepositories(
    installationToken: string,
  ): Promise<ReadonlyArray<GitHubInstallationRepo>> {
    // ASSUMPTION: GET /installation/repositories?per_page=100 lists granted repos; add Link
    // pagination if >100 repositories are granted.
    let response: Response;
    try {
      response = await fetch("https://api.github.com/installation/repositories?per_page=100", {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${installationToken}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
      });
    } catch {
      throw new UnavailableError("github");
    }
    if (response.status === 401 || response.status === 403 || response.status === 404) {
      throw new GitHubInstallationRevokedError();
    }
    if (!response.ok) throw new UnavailableError("github");

    let data: {
      repositories?: ReadonlyArray<{ id: number; full_name: string; default_branch: string }>;
    };
    try {
      data = (await response.json()) as typeof data;
    } catch {
      throw new UnavailableError("github");
    }
    return (data.repositories ?? []).map((repo) => ({
      githubRepoId: BigInt(repo.id),
      fullName: repo.full_name,
      defaultBranch: repo.default_branch,
    }));
  }

  async hasBranch(installationToken: string, fullName: string, branch: string): Promise<boolean> {
    let response: Response;
    try {
      response = await fetch(
        `https://api.github.com/repos/${fullName}/branches/${encodeURIComponent(branch)}`,
        {
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${installationToken}`,
            "X-GitHub-Api-Version": "2022-11-28",
          },
        },
      );
    } catch {
      throw new UnavailableError("github");
    }
    if (response.status === 404) return false;
    if (response.status === 401 || response.status === 403) {
      throw new GitHubInstallationRevokedError();
    }
    if (!response.ok) throw new UnavailableError("github");
    return true;
  }
}

export interface ListedRepository {
  readonly githubRepoId: string;
  readonly fullName: string;
  readonly defaultBranch: string;
  readonly releaseBranch: "main";
  readonly mainExists: boolean;
  readonly alreadyLinkedProjectId: ProjectId | null;
}

@Injectable()
export class RepositoriesService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: GithubRepositoriesRepository,
    private readonly tokenService: InstallationTokenService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Optional()
    @Inject(GITHUB_REPOSITORIES_CLIENT)
    private readonly reposClient: GitHubRepositoriesClient = new FetchGitHubRepositoriesClient(),
    @Optional()
    @Inject(GITHUB_REPOSITORIES_LOGGER)
    private readonly logger: LoggerService = new Logger(RepositoriesService.name),
  ) {}

  async listForOrganization(
    ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<Result<ReadonlyArray<ListedRepository>>> {
    if (ctx.actor.kind !== "user") {
      throw new ForbiddenError("ROLE_INSUFFICIENT");
    }
    await this.permissions.assertCan(ctx, "org.view", {
      type: "organization",
      id: organizationId,
      organizationId,
    });

    const loaded = await this.db.withTransaction(async (tx) => {
      const installation = await this.repo.findActiveInstallationForOrgInTx(tx, organizationId);
      if (!installation || installation.status !== "connected") {
        return undefined;
      }
      const linked = await this.repo.listLinkedByInstallationInTx(
        tx,
        installation.id as GitHubInstallationId,
      );
      return { installation, linked };
    });

    if (!loaded) {
      return fail(
        "ineligible",
        "M1_GITHUB_NOT_CONNECTED",
        "Connect GitHub for this organization first.",
      );
    }

    const linkedByGithubId = new Map<bigint, ProjectId>(
      loaded.linked.map((row) => [row.githubRepoId, row.projectId]),
    );

    // Network calls run outside any DB transaction (BE-12). Token is never stored or logged.
    let repos: ReadonlyArray<GitHubInstallationRepo>;
    const items: ListedRepository[] = [];
    try {
      const { token } = await this.tokenService.getApiToken(
        loaded.installation.githubInstallationId,
      );
      repos = await this.reposClient.listInstallationRepositories(token);
      for (const r of repos) {
        // IMP-M1-007: release branch is always `main`; check `main` when defaultBranch differs.
        const mainExists =
          r.defaultBranch === "main"
            ? true
            : await this.reposClient.hasBranch(token, r.fullName, "main");
        items.push({
          githubRepoId: String(r.githubRepoId),
          fullName: r.fullName,
          defaultBranch: r.defaultBranch,
          releaseBranch: "main",
          mainExists,
          alreadyLinkedProjectId: linkedByGithubId.get(r.githubRepoId) ?? null,
        });
      }
    } catch (error) {
      if (error instanceof GitHubInstallationRevokedError) {
        this.tokenService.forgetApiToken(loaded.installation.githubInstallationId);
        return fail(
          "ineligible",
          "M1_GITHUB_NOT_CONNECTED",
          "Connect GitHub for this organization first.",
        );
      }
      if (error instanceof UnavailableError) throw error;
      throw new UnavailableError("github");
    }

    this.logger.log({
      organizationId,
      repositoryCount: items.length,
      msg: "Listed GitHub installation repositories",
    });
    return ok(items);
  }
}
