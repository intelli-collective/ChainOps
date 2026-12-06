// C-007 contract suite: run reads (ADR-026 rule 13.3, TST-11).
// Runs against the stand-in now; the real side is added by the M1 run tickets.
import { type m1, STAGE_STATUS_VALUES } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { m1Ids, RunReadServiceStandIn } from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type RunReadService = m1.RunReadService;

const ctx = userCtx(fx.user.developer.id);

const runReadContract = defineContractSuite<RunReadService>("RunReadService", (runs) => {
  it("[C-007] returns the evidence of a finished run", async () => {
    const result = await runs().getEvidence(ctx, m1Ids.run128);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ runId: m1Ids.run128, runNumber: 128, branch: "main" });
    expect(STAGE_STATUS_VALUES).toContain(result.value.build.status);
  });

  it("[C-007] evidence carries build variable names only, never values", async () => {
    const result = await runs().getEvidence(ctx, m1Ids.run128);
    if (!result.ok) throw new Error("expected evidence");
    for (const name of result.value.buildVariableNames) expect(name).not.toContain("=");
  });

  it("[C-007] a run not in scope is not found", async () => {
    const result = await runs().getEvidence(ctx, m1Ids.unknownRun);
    expect(result).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
  });

  it("[C-007] batched summaries omit runs not in scope", async () => {
    const summaries = await runs().getRunSummaries(ctx, [m1Ids.run128, m1Ids.unknownRun]);
    expect([...summaries.keys()]).toEqual([m1Ids.run128]);
    expect(summaries.get(m1Ids.run128)).toMatchObject({ status: "finished", outcome: "passed" });
  });
});

runReadContract("stand-in", () => new RunReadServiceStandIn());
