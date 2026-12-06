// C-016 contract suite: scan reads (ADR-027 rule 3.6, TST-11).
// Runs against the stand-in now; the real side is added by T-M4-002 / T-M4-003.
import type { m4 } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  cleanScanSummary,
  m4Runs,
  ScanReadServiceStandIn,
} from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type ScanReadService = m4.ScanReadService;

const ctx = userCtx(fx.user.developer.id);

const scanContract = defineContractSuite<ScanReadService>("ScanReadService", (scans) => {
  it("[C-016] returns the scan summary of a scanned run", async () => {
    const summary = await scans().getForRun(ctx, m4Runs.r128);
    expect(summary).toMatchObject({ runId: m4Runs.r128, status: "succeeded" });
  });

  it("[C-016] returns null for a run that never reached Slither", async () => {
    expect(await scans().getForRun(ctx, m4Runs.unknown)).toBeNull();
  });
});

scanContract("stand-in", () => new ScanReadServiceStandIn([cleanScanSummary(m4Runs.r128)]));
