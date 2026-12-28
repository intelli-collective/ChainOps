// Lists repositories visible to an organization's GitHub App installation (M1.1.F02, IMP-M1-007).
import { Inject, Injectable, Logger, type LoggerService, Optional } from "@nestjs/common";
import {
  type CallContext,
  type GitHubInstallationId,
  m5,
  type OrganizationId,
  type ProjectId,
  type RepositoryId,
  type Result,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { githubFetch, githubJson } from "../infra/github/github-http-client.js";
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

const PAGE_SIZE = 100;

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
    const all: GitHubInstallationRepo[] = [];
    for (let page = 1; ; page += 1) {
      const response = await githubFetch(
        `https://api.github.com/installation/repositories?per_page=${PAGE_SIZE}&page=${page}`,
        {
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${installationToken}`,
            "X-GitHub-Api-Version": "2022-11-28",
          },
        },
      );
      // A rate limit is also a 403; it says nothing about access.
      if (response.status === 403 && response.headers?.get("x-ratelimit-remaining") === "0") {
        throw new UnavailableError("github");
      }
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        throw new GitHubInstallationRevokedError();
      }
      if (!response.ok) throw new UnavailableError("github");

      const data = await githubJson<{
        repositories?: ReadonlyArray<{ id: number; full_name: string; default_branch: string }>;
      }>(response);
      const items = data.repositories ?? [];
      all.push(
        ...items.map((repo) => ({
          githubRepoId: BigInt(repo.id),
          fullName: repo.full_name,
          defaultBranch: repo.default_branch,
        })),
      );
      if (items.length < PAGE_SIZE) return all;
    }
  }

  async hasBranch(installationToken: string, fullName: string, branch: string): Promise<boolean> {
    const response = await githubFetch(
      `https://api.github.com/repos/${fullName}/branches/${encodeURIComponent(branch)}`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${installationToken}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
      },
    );
    if (response.status === 404) return false;
    if (response.status === 401 || response.status === 403) {
      throw new GitHubInstallationRevokedError();
    }
    if (!response.ok) throw new UnavailableError("github");
    return true;
  }
}

export interface ListedRepository {
  readonly repositoryId: RepositoryId;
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

    const installation = await this.db.withTransaction((tx) =>
      this.repo.findActiveInstallationForOrgInTx(tx, organizationId),
    );
    if (!installation || installation.status !== "connected") return notConnected();

    // Network calls run outside any DB transaction (BE-12). Token is never stored or logged.
    let repos: ReadonlyArray<GitHubInstallationRepo>;
    const mainExists = new Map<bigint, boolean>();
    try {
      const { token } = await this.tokenService.getApiToken(installation.githubInstallationId);
      repos = await this.reposClient.listInstallationRepositories(token);
      for (const r of repos) {
        // IMP-M1-007: release branch is always `main`; check `main` when defaultBranch differs.
        mainExists.set(
          r.githubRepoId,
          r.defaultBranch === "main" ||
            (await this.reposClient.hasBranch(token, r.fullName, "main")),
        );
      }
    } catch (error) {
      if (error instanceof GitHubInstallationRevokedError) {
        this.tokenService.forgetApiToken(installation.githubInstallationId);
        return notConnected();
      }
      if (error instanceof UnavailableError) throw error;
      throw new UnavailableError("github");
    }

    const items = await this.db.withTransaction(async (tx) => {
      const current = await this.repo.lockActiveInstallationForOrgInTx(tx, organizationId);
      // Disconnected or replaced while GitHub was answering: the list is no longer valid.
      if (current?.id !== installation.id || current.status !== "connected") return undefined;
      const installationId = installation.id as GitHubInstallationId;
      const linked = new Map(
        (await this.repo.listLinkedByInstallationInTx(tx, installationId)).map((row) => [
          row.githubRepoId,
          row,
        ]),
      );
      const granted = await this.repo.upsertGrantedInTx(
        tx,
        installationId,
        repos.filter((r) => !linked.has(r.githubRepoId)),
      );
      return repos.map((r): ListedRepository => {
        const link = linked.get(r.githubRepoId);
        const repositoryId = link?.repositoryId ?? granted.get(r.githubRepoId);
        if (!repositoryId) throw new UnavailableError("database");
        return {
          repositoryId,
          githubRepoId: String(r.githubRepoId),
          fullName: r.fullName,
          defaultBranch: r.defaultBranch,
          releaseBranch: "main",
          mainExists: mainExists.get(r.githubRepoId) ?? false,
          alreadyLinkedProjectId: link?.projectId ?? null,
        };
      });
    });

    if (!items) return notConnected();

    this.logger.log({
      organizationId,
      repositoryCount: items.length,
      msg: "Listed GitHub installation repositories",
    });
    return ok(items);
  }
  /**
   * Asks GitHub for `main` every time, also when it is the default branch: an empty repository
   * names `main` as its default but has no such branch yet (LATER-M1-019).
   */
  async checkReleaseBranch(
    ctx: CallContext,
    repositoryId: RepositoryId,
  ): Promise<Result<{ readonly mainExists: true; readonly defaultBranch: string }>> {
    await this.permissions.assertCan(ctx, "org.view", {
      type: "organization",
      id: ctx.organizationId,
      organizationId: ctx.organizationId,
    });
    const repository = await this.db.withTransaction((tx) =>
      this.repo.findForOrgInTx(tx, ctx.organizationId, repositoryId),
    );
    if (!repository) return notGranted();

    let exists: boolean;
    try {
      const { token } = await this.tokenService.getApiToken(repository.githubInstallationId);
      exists = await this.reposClient.hasBranch(token, repository.fullName, "main");
    } catch (error) {
      if (error instanceof GitHubInstallationRevokedError) {
        this.tokenService.forgetApiToken(repository.githubInstallationId);
        return notConnected();
      }
      if (error instanceof UnavailableError) throw error;
      throw new UnavailableError("github");
    }
    if (!exists) {
      return fail(
        "ineligible",
        "M1_RELEASE_BRANCH_MISSING",
        "This repository has no `main` branch. ChainOps releases only from `main`.",
      );
    }
    return ok({ mainExists: true, defaultBranch: repository.defaultBranch });
  }
}

function notConnected(): Result<never> {
  return fail(
    "ineligible",
    "M1_GITHUB_NOT_CONNECTED",
    "Connect GitHub for this organization first.",
  );
}

export function notGranted(): Result<never> {
  return fail(
    "notFound",
    "M1_REPOSITORY_NOT_GRANTED",
    "ChainOps can't access this repository. Grant access in GitHub.",
  );
}
