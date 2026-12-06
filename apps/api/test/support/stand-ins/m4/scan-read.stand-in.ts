// Stand-in for M4's C-016 scan reads (TST-10, TST-11; ADR-027 rule 3.6).
// In memory only: tests seed the scan summaries they need. `null` = the run never reached Slither.
import type { CallContext, IsoUtcString, m4, RunId } from "@chainops/contracts";
import { m4Ids } from "./ids.js";

type ScanReadService = m4.ScanReadService;
type ScanSummary = m4.ScanSummary;

/** A succeeded scan with no findings, for a run. */
export function cleanScanSummary(runId: RunId, overrides: Partial<ScanSummary> = {}): ScanSummary {
  return {
    scanId: m4Ids.scan(1),
    runId,
    status: "succeeded",
    failureReason: null,
    findingCounts: { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 },
    slitherVersion: "<SLITHER_VERSION>",
    finishedAt: "2026-12-05T10:00:00.000Z" as IsoUtcString,
    ...overrides,
  };
}

export class ScanReadServiceStandIn implements ScanReadService {
  private readonly scans: ReadonlyMap<RunId, ScanSummary>;

  constructor(seed: ReadonlyArray<ScanSummary> = []) {
    this.scans = new Map(seed.map((scan) => [scan.runId, scan]));
  }

  getForRun(_ctx: CallContext, runId: RunId): Promise<ScanSummary | null> {
    return Promise.resolve(this.scans.get(runId) ?? null);
  }
}
