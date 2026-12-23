// C-034 — M2 dashboard section (ADR-027 rule 6.1): the latest deployment attempt and the latest
// release per environment. It puts the two C-026 reads side by side and adds no query of its own.
// The caller (M5 dashboard) checks `project.view` once at the top (ADR-027 rule 6.2); the C-026
// reads also check it, so a caller without it gets empty lists, never another project's rows.
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, m2, type ProjectId } from "@chainops/contracts";

@Injectable()
export class DeploymentDashboardFacade implements m2.DeploymentDashboardProvider {
  constructor(
    @Inject(m2.REGISTRY_READ_SERVICE) private readonly registry: m2.RegistryReadService,
  ) {}

  /**
   * ASSUMPTION: the two C-026 reads load the project's whole attempt and active-entry history and
   * keep the newest per environment, which is fine at demo scale. If the dashboard polling makes
   * that matter, only an M2 repository read changes (a new index would be a shared-table change).
   */
  async getDashboardSummary(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<m2.DeploymentDashboardSummary> {
    const [latestDeploymentPerEnvironment, latestReleases] = await Promise.all([
      this.registry.getLatestDeployments(ctx, projectId),
      this.registry.listLatestReleases(ctx, projectId),
    ]);
    return { latestDeploymentPerEnvironment, latestReleases };
  }
}
