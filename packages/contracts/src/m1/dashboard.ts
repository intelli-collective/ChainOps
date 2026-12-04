// @provider m1
// @consumers m5 (dashboard)
// C-034 M1 dashboard section (contracts.d.ts §11, §15; ADR-027 rule 6.1).
import type { DashboardSummaryProvider } from "../m5/dashboard.js";
import type { ProjectSourceStatus } from "./github-status.js";
import type { RunSummary } from "./runs.js";

/** M1 dashboard section (ADR-027 rule 6.1). */
export interface PipelineDashboardSummary {
  readonly latestRuns: ReadonlyArray<RunSummary>;
  readonly source: ProjectSourceStatus | null;
}
export type PipelineDashboardProvider = DashboardSummaryProvider<PipelineDashboardSummary>;
