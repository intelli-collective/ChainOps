// @provider m2
// @consumers m5 (dashboard)
// C-034 M2 dashboard section (contracts.d.ts §13, §15; ADR-027 rule 6.1).
import type { DashboardSummaryProvider } from "../m5/dashboard.js";
import type { DeploymentSummary, LatestRelease } from "./registry.js";

/** M2 dashboard section. */
export interface DeploymentDashboardSummary {
  readonly latestDeploymentPerEnvironment: ReadonlyArray<DeploymentSummary>;
  readonly latestReleases: ReadonlyArray<LatestRelease>;
}
export type DeploymentDashboardProvider = DashboardSummaryProvider<DeploymentDashboardSummary>;
