// Stand-in for M1's C-034 dashboard section (TST-10; ADR-027 rule 6.1).
// In memory only: no runs and no source unless a test passes a summary.
import type { m1 } from "@chainops/contracts";

export class PipelineDashboardStandIn implements m1.PipelineDashboardProvider {
  constructor(
    private readonly summary: m1.PipelineDashboardSummary = { latestRuns: [], source: null },
  ) {}

  getDashboardSummary(): Promise<m1.PipelineDashboardSummary> {
    return Promise.resolve(this.summary);
  }
}
