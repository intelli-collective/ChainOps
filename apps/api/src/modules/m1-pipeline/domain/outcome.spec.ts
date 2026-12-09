import { expect, it } from "vitest";
import { stageOutcome } from "./outcome.js";

it.each([
  [{ name: "checkout", status: "failed" }, "execution_error"],
  [{ name: "build", status: "failed" }, "compile_failed"],
  [{ name: "test", status: "failed" }, "test_failed"],
  [{ name: "slither", status: "failed" }, "execution_error"],
  [{ name: "policy", status: "failed" }, "execution_error"],
  [{ name: "policy", status: "passed", policyDecision: "blocked" }, "policy_blocked"],
  [{ name: "policy", status: "passed", policyDecision: "allowed" }, "passed"],
  [{ name: "policy", status: "passed", policyDecision: "review_required" }, "passed"],
  [{ name: "policy", status: "passed" }, "execution_error"],
  [{ name: "build", status: "failed", outcome: "execution_error" }, "execution_error"],
  [{ name: "test", status: "failed", outcome: "execution_error" }, "execution_error"],
  [{ name: "test", status: "failed", outcome: "cancelled" }, "cancelled"],
  [{ name: "cleanup", status: "failed", outcome: "execution_error" }, undefined],
  [{ name: "build", status: "passed" }, undefined],
] satisfies ReadonlyArray<readonly [Parameters<typeof stageOutcome>[0], string | undefined]>)(
  "[AC-T-M1-021] maps %j to %s (ADR-026 r2)",
  (input, expected) => expect(stageOutcome(input)).toBe(expected),
);
