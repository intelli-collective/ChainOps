// @provider m5
// @consumers web (HTTP); m1, m2, m3, m4 implement DashboardSummaryProvider
// C-034 dashboard and C-035 release report composition (contracts.d.ts §15; ADR-027). Each
// module's own provider type (e.g. PipelineDashboardProvider) lives in that module's folder.
import type {
  CallContext,
  CorrelationId,
  IsoUtcString,
  ProjectId,
  RegistryEntryId,
} from "../common/index.js";
import type { ErrorCode } from "../errors/index.js";
import type { RunEvidence } from "../m1/runs.js";
import type { ArtifactDetail } from "../m1/artifacts.js";
import type { PipelineDashboardSummary } from "../m1/dashboard.js";
import type { DeploymentDashboardSummary } from "../m2/dashboard.js";
import type { ReleaseEvidence } from "../m2/registry.js";
import type { MonitoringDashboardSummary } from "../m3/dashboard.js";
import type { WatcherDisplay } from "../m3/watcher-read.js";
import type { GovernanceDashboardSummary } from "../m4/dashboard.js";
import type { RunGovernanceView } from "../m4/governance.js";
import type { ScanSummary } from "../m4/scans.js";
import type { AuditEvent } from "./audit.js";

/** Every module exposes one dashboard read; M5 calls them in parallel. */
export interface DashboardSummaryProvider<S> {
  getDashboardSummary(ctx: CallContext, projectId: ProjectId): Promise<S>;
}

/** A section that failed shows "unavailable" on its own (ADR-027 rule 6.3). */
export type DashboardSection<S> =
  | { readonly status: "ok"; readonly data: S }
  | {
      readonly status: "unavailable";
      readonly code: ErrorCode;
      readonly correlationId: CorrelationId;
    };

/** HTTP DTO of the project dashboard (JSON; bigint fields serialized as strings by the API layer). */
export interface ProjectDashboard {
  readonly projectId: ProjectId;
  readonly generatedAt: IsoUtcString;
  readonly pipeline: DashboardSection<PipelineDashboardSummary>;
  readonly governance: DashboardSection<GovernanceDashboardSummary>;
  readonly deployments: DashboardSection<DeploymentDashboardSummary>;
  readonly monitoring: DashboardSection<MonitoringDashboardSummary>;
  readonly recentActivity: DashboardSection<ReadonlyArray<AuditEvent>>;
}

/** Live release report, keyed by Registry entry (Gate1 OQ-37). Missing evidence is shown as missing. */
export interface ReleaseReport {
  readonly registryEntryId: RegistryEntryId;
  readonly generatedAt: IsoUtcString;
  readonly release: ReleaseEvidence;
  readonly run: RunEvidence | null;
  readonly artifact: ArtifactDetail | null;
  readonly governance: RunGovernanceView | null;
  readonly scan: ScanSummary | null;
  readonly watcher: WatcherDisplay;
  readonly missing: ReadonlyArray<"run" | "artifact" | "governance" | "scan">;
}
