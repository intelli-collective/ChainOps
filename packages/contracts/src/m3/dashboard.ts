// @provider m3
// @consumers m5 (dashboard)
// C-034 M3 dashboard section (contracts.d.ts §14, §15; ADR-027 rule 6.1).
import type { WatcherState } from "../common/index.js";
import type { DashboardSummaryProvider } from "../m5/dashboard.js";

/** M3 dashboard section. */
export interface MonitoringDashboardSummary {
  readonly watcherCountsByState: Readonly<Record<WatcherState, number>>;
  readonly openAlertCount: number;
}
export type MonitoringDashboardProvider = DashboardSummaryProvider<MonitoringDashboardSummary>;
