// @provider m1
// @consumers m5 (Integrations card, project settings, dashboard)
// C-032 GitHub connection status reads (contracts.d.ts §10; ADR-026 rule 11.5).
import type {
  CallContext,
  ConnectionStatus,
  GitHubInstallationId,
  IsoUtcString,
  OrganizationId,
  ProjectId,
  RepositoryId,
  Result,
} from "../common/index.js";

/** C-032 shapes for GitHub status (ADR-026 rule 11.5). */
export interface ProjectSourceStatus {
  readonly repositoryId: RepositoryId;
  readonly repoFullName: string;
  readonly defaultBranch: string;
  readonly releaseBranch: "main";
  readonly status: ConnectionStatus;
  readonly lastError: string | null;
  readonly installationStatus: ConnectionStatus;
}
export interface OrgInstallationStatus {
  readonly installationId: GitHubInstallationId | null;
  readonly accountLogin: string | null;
  readonly status: ConnectionStatus | "not_connected";
  readonly repositoryCount: number;
  readonly connectedAt: IsoUtcString | null;
}

/**
 * C-032 — GitHub connection status reads.
 * @provider m1  @consumers m5 (organization Integrations card, project settings, dashboard)
 * @mode sync, in-process, read-only.
 */
export interface GitHubStatusService {
  getProjectSourceStatus(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<Result<ProjectSourceStatus>>;
  getOrgInstallation(
    ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<OrgInstallationStatus>;
}
