// @provider m4
// @consumers m5 (dashboard, release report), m1 (run page)
// C-016 scan reads (contracts.d.ts §12; ADR-027 rule 3.6).
import type {
  CallContext,
  IsoUtcString,
  RunId,
  ScanFailureReason,
  ScanId,
  ScanStatus,
} from "../common/index.js";
import type { FindingCounts } from "./stages.js";

export interface ScanSummary {
  readonly scanId: ScanId;
  readonly runId: RunId;
  readonly status: ScanStatus;
  readonly failureReason: ScanFailureReason | null;
  readonly findingCounts: FindingCounts;
  readonly slitherVersion: string | null;
  readonly finishedAt: IsoUtcString | null;
}

/**
 * C-016 — Scan reads (release report, dashboard, run page).
 * @provider m4  @consumers m5, m1 (run page)
 * @mode sync, read-only. `null` = the run never reached the Slither stage.
 */
export interface ScanReadService {
  getForRun(ctx: CallContext, runId: RunId): Promise<ScanSummary | null>;
}
