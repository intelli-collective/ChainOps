// C-012 contract suite: approval decision command (ADR-022 rule 4, TST-11).
// Runs against the stand-in now; the real side is added by the M4 approval-decision ticket.
import type { m4, RequestKey } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { ApprovalServiceStandIn, m4Runs } from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type ApprovalService = m4.ApprovalService;
type DecideRunInput = m4.DecideRunInput;

const ctx = userCtx(fx.user.approverDeveloper.id);
const input = (overrides: Partial<DecideRunInput> = {}): DecideRunInput => ({
  runId: m4Runs.r128,
  decision: "approve",
  requestKey: "019ae000-0000-7000-8000-000000460001" as RequestKey,
  ...overrides,
});

const approvalContract = defineContractSuite<ApprovalService>("ApprovalService", (approvals) => {
  it("[C-012] approves a pending run as a human decision", async () => {
    const result = await approvals().decideRun(ctx, input());
    expect(result).toMatchObject({
      ok: true,
      value: {
        runId: m4Runs.r128,
        approvalStatus: "approved",
        approvalSource: "human",
        reviewerUserId: fx.user.approverDeveloper.id,
      },
    });
  });

  it("[C-012] first valid decision wins (M4_ALREADY_DECIDED)", async () => {
    const service = approvals();
    await service.decideRun(ctx, input());
    const second = await service.decideRun(ctx, input({ decision: "reject", reason: "late" }));
    expect(second).toMatchObject({ ok: false, error: { code: "M4_ALREADY_DECIDED" } });
  });

  it("[C-012] a rejection needs a reason (M4_REASON_REQUIRED)", async () => {
    const result = await approvals().decideRun(ctx, input({ decision: "reject" }));
    expect(result).toMatchObject({ ok: false, error: { code: "M4_REASON_REQUIRED" } });
  });

  it("[C-012] a run without an approval entry is refused (M4_NO_APPROVAL_ENTRY)", async () => {
    const result = await approvals().decideRun(ctx, input({ runId: m4Runs.unknown }));
    expect(result).toMatchObject({ ok: false, error: { code: "M4_NO_APPROVAL_ENTRY" } });
  });
});

approvalContract(
  "stand-in",
  () => new ApprovalServiceStandIn({ entries: [{ runId: m4Runs.r128 }] }),
);

it.each([
  ["policyBlocked", "M4_POLICY_BLOCKED"],
  ["notReleaseBranch", "M4_NOT_RELEASE_BRANCH"],
] as const)("[C-012] stand-in refuses a run seeded with %s (%s)", async (flag, code) => {
  const approvals = new ApprovalServiceStandIn({ entries: [{ runId: m4Runs.r129, [flag]: true }] });
  const result = await approvals.decideRun(ctx, input({ runId: m4Runs.r129 }));
  expect(result).toMatchObject({ ok: false, error: { code } });
});

it("[C-012] stand-in denies with the permission reason (M4_APPROVAL_NOT_ALLOWED)", async () => {
  const approvals = new ApprovalServiceStandIn({
    entries: [{ runId: m4Runs.r128 }],
    deny: "NOT_ON_APPROVER_LIST",
  });
  const result = await approvals.decideRun(ctx, input());
  expect(result).toMatchObject({
    ok: false,
    error: { code: "M4_APPROVAL_NOT_ALLOWED", reasons: [{ code: "NOT_ON_APPROVER_LIST" }] },
  });
  expect(approvals.decisionOf(m4Runs.r128)).toBeUndefined();
});
