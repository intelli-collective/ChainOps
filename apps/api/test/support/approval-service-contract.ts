import type { CallContext, m4, RequestKey, RunId, UserId } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "./contract-suite.js";

type ApprovalScenario = {
  readonly service: m4.ApprovalService;
  readonly ctx: CallContext;
  readonly runId: RunId;
  readonly missingRunId: RunId;
  readonly reviewerUserId: UserId;
};

/** A fresh key per call: a key is scoped to its run and payload, so tests must not share one. */
const freshKey = () => globalThis.crypto.randomUUID() as RequestKey;

export const approvalServiceContract = defineContractSuite<ApprovalScenario>(
  "ApprovalService",
  (scenario) => {
    const run = (overrides: Partial<m4.DecideRunInput> = {}) => {
      const { service, ctx, runId } = scenario();
      return service.decideRun(ctx, {
        runId,
        decision: "approve",
        requestKey: freshKey(),
        ...overrides,
      });
    };
    it("[C-012] approves a pending run as a human decision", async () => {
      const result = await run();
      expect(result).toMatchObject({
        ok: true,
        value: {
          runId: scenario().runId,
          approvalStatus: "approved",
          approvalSource: "human",
          reviewerUserId: scenario().reviewerUserId,
        },
      });
    });

    it("[C-012] only one of two competing decisions wins", async () => {
      const results = await Promise.all([
        run(),
        run({
          decision: "reject",
          reason: "A security finding requires a fix.",
          requestKey: "019ae000-0000-7000-8000-000000460002" as RequestKey,
        }),
      ]);
      expect(results.filter((result) => result.ok)).toHaveLength(1);
      expect(results.find((result) => !result.ok)).toMatchObject({
        ok: false,
        error: { code: "M4_ALREADY_DECIDED" },
      });
    });

    it("[C-012] replays the successful decision for the same request", async () => {
      const request = {
        decision: "reject",
        reason: "The fix needs a test.",
        requestKey: freshKey(),
      } as const;
      const first = await run(request);
      expect(first).toMatchObject({ ok: true, value: { approvalStatus: "rejected" } });
      expect(await run(request)).toEqual(first);
    });

    it.each([{}, { reason: " \t\n " }])(
      "[AC-M4.4.F02-02] refuses an empty rejection reason (%j)",
      async (fields) => {
        const result = await run({ decision: "reject", ...fields });
        expect(result).toMatchObject({ ok: false, error: { code: "M4_REASON_REQUIRED" } });
      },
    );

    it("[C-012] a run without an approval entry is refused (M4_NO_APPROVAL_ENTRY)", async () => {
      const result = await run({ runId: scenario().missingRunId });
      expect(result).toMatchObject({ ok: false, error: { code: "M4_NO_APPROVAL_ENTRY" } });
    });
  },
);
