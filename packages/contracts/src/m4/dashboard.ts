// @provider m4
// @consumers m5 (dashboard)
// C-034 M4 dashboard section (contracts.d.ts §12, §15; ADR-027 rule 6.1).
import type { DashboardSummaryProvider } from "../m5/dashboard.js";
import type { ScanSummary } from "./scans.js";
import type { FindingCounts } from "./stages.js";

/** M4 dashboard section (ADR-027 rule 6.1). */
export interface GovernanceDashboardSummary {
  /** Pending filter only (excludes auto-approved and closed by reevaluation). */
  readonly pendingApprovalCount: number;
  readonly autoApprovedLocalOnlyCount: number;
  readonly latestScan: ScanSummary | null;
  readonly openFindingCounts: FindingCounts;
}
export type GovernanceDashboardProvider = DashboardSummaryProvider<GovernanceDashboardSummary>;
