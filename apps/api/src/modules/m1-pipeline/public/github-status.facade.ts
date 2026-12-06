// C-032 — GitHub connection status reads (ADR-026 rule 11.5).
import { Injectable } from "@nestjs/common";
import type {
  CallContext,
  GitHubInstallationId,
  IsoUtcString,
  m1,
  OrganizationId,
  ProjectId,
  Result,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";

@Injectable()
export class GitHubStatusFacade implements m1.GitHubStatusService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: GithubRepositoriesRepository,
  ) {}

  async getProjectSourceStatus(
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<Result<m1.ProjectSourceStatus>> {
    const row = await this.db.withTransaction((tx) =>
      this.repo.findProjectSourceInTx(tx, projectId),
    );
    if (!row) {
      return fail("notFound", "PLATFORM_NOT_FOUND", "Project not found.");
    }
    return ok({
      repositoryId: row.repository.id,
      repoFullName: row.repository.fullName,
      defaultBranch: row.repository.defaultBranch,
      releaseBranch: "main",
      status: row.repository.status,
      lastError: row.repository.lastError,
      installationStatus: row.installationStatus,
    });
  }

  async getOrgInstallation(
    _ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<m1.OrgInstallationStatus> {
    return this.db.withTransaction(async (tx) => {
      const installation = await this.repo.findActiveInstallationForOrgInTx(tx, organizationId);
      if (!installation) {
        return {
          installationId: null,
          accountLogin: null,
          status: "not_connected",
          repositoryCount: 0,
          connectedAt: null,
        };
      }
      const installationId = installation.id as GitHubInstallationId;
      const repositoryCount = await this.repo.countConnectedRepositoriesInTx(tx, installationId);
      return {
        installationId,
        accountLogin: installation.githubAccountLogin,
        status: installation.status,
        repositoryCount,
        connectedAt: installation.createdAt.toISOString() as IsoUtcString,
      };
    });
  }
}
