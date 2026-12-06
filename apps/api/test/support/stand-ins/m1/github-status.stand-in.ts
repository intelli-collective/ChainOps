// Stand-in for M1's C-032 GitHub connection status reads (TST-10, TST-11; ADR-026 rule 11.5).
// In memory only: ChainOps Team has a connected installation; ChainVault is linked to one repository.
import type {
  CallContext,
  IsoUtcString,
  m1,
  OrganizationId,
  ProjectId,
  Result,
} from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { fx } from "../../fixtures/index.js";
import { m1Ids } from "./ids.js";

type GitHubStatusService = m1.GitHubStatusService;
type OrgInstallationStatus = m1.OrgInstallationStatus;
type ProjectSourceStatus = m1.ProjectSourceStatus;

export const chainVaultSource: ProjectSourceStatus = {
  repositoryId: m1Ids.repository,
  repoFullName: "chainops-team/chainvault",
  defaultBranch: "main",
  releaseBranch: "main",
  status: "connected",
  lastError: null,
  installationStatus: "connected",
};

export const chainOpsTeamInstallation: OrgInstallationStatus = {
  installationId: m1Ids.installation,
  accountLogin: "chainops-team",
  status: "connected",
  repositoryCount: 2,
  connectedAt: "2026-12-01T09:00:00.000Z" as IsoUtcString,
};

export const notConnected: OrgInstallationStatus = {
  installationId: null,
  accountLogin: null,
  status: "not_connected",
  repositoryCount: 0,
  connectedAt: null,
};

export interface GitHubStatusOptions {
  readonly projects?: ReadonlyMap<ProjectId, ProjectSourceStatus>;
  readonly organizations?: ReadonlyMap<OrganizationId, OrgInstallationStatus>;
}

export class GitHubStatusServiceStandIn implements GitHubStatusService {
  private readonly projects: ReadonlyMap<ProjectId, ProjectSourceStatus>;
  private readonly organizations: ReadonlyMap<OrganizationId, OrgInstallationStatus>;

  constructor(options: GitHubStatusOptions = {}) {
    this.projects = options.projects ?? new Map([[fx.project.chainVault.id, chainVaultSource]]);
    this.organizations =
      options.organizations ?? new Map([[fx.org.chainOpsTeam.id, chainOpsTeamInstallation]]);
  }

  getProjectSourceStatus(
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<Result<ProjectSourceStatus>> {
    const source = this.projects.get(projectId);
    return Promise.resolve(
      source ? ok(source) : fail("notFound", "PLATFORM_NOT_FOUND", "Project not found."),
    );
  }

  /** An organization without an installation is `not_connected`, not an error. */
  getOrgInstallation(
    _ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<OrgInstallationStatus> {
    return Promise.resolve(this.organizations.get(organizationId) ?? notConnected);
  }
}
