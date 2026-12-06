// C-010 / C-011 contract suite: run finalization hook and governance reads (ADR-022, TST-11).
// Runs against the stand-in now; the real side is added by the M4 approval-entry ticket.
import type { m4, Tx } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { GovernanceServiceStandIn, m4Runs } from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type GovernanceService = m4.GovernanceService;
type RunFinalizedSummary = m4.RunFinalizedSummary;

const ctx = userCtx(fx.user.developer.id);
// The real hook receives M1's open transaction; the stand-in does not use it.
const tx = {} as Tx;

const summary = (overrides: Partial<RunFinalizedSummary> = {}): RunFinalizedSummary => ({
  runId: m4Runs.r128,
  projectId: fx.project.chainVault.id,
  runNumber: 128,
  outcome: "passed",
  branch: "main",
  triggeredByUserId: fx.user.developer.id,
  policyEvaluationId: null,
  ...overrides,
});

const governanceContract = defineContractSuite<GovernanceService>(
  "GovernanceService",
  (governance) => {
    it("[C-010] a failed run creates no approval entry", async () => {
      const result = await governance().onRunFinalizedInTx(
        tx,
        ctx,
        summary({ outcome: "test_failed" }),
      );
      expect(result).toEqual({
        approvalEntryCreated: false,
        approvalStatus: null,
        approvalSource: null,
      });
    });

    it("[C-010] delivered twice → one effect (same result)", async () => {
      const service = governance();
      const first = await service.onRunFinalizedInTx(tx, ctx, summary());
      expect(await service.onRunFinalizedInTx(tx, ctx, summary())).toEqual(first);
    });

    it("[C-011] reads the approval state written at finalization", async () => {
      const service = governance();
      const finalized = await service.onRunFinalizedInTx(tx, ctx, summary());
      const views = await service.getRunGovernance(ctx, [m4Runs.r128]);
      expect(views.get(m4Runs.r128)).toMatchObject({
        runId: m4Runs.r128,
        approvalStatus: finalized.approvalStatus,
        approvalSource: finalized.approvalSource,
      });
    });

    it("[C-011] leaves out runs it does not know", async () => {
      const views = await governance().getRunGovernance(ctx, [m4Runs.unknown]);
      expect(views.has(m4Runs.unknown)).toBe(false);
    });
  },
);

governanceContract("stand-in", () => new GovernanceServiceStandIn());

it("[C-010] stand-in: a passed run enters approval as pending", async () => {
  const governance = new GovernanceServiceStandIn();
  expect(await governance.onRunFinalizedInTx(tx, ctx, summary())).toEqual({
    approvalEntryCreated: true,
    approvalStatus: "pending_approval",
    approvalSource: null,
  });
  expect(governance.finalizedSummaries).toHaveLength(1);
});
