import type { m4 } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { evaluatePolicyRules } from "./policy-evaluation.js";

const none: m4.FindingCounts = { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 };
const defaults = { blockOnSeverities: ["high"], reviewOnSeverities: ["medium"] } as const;
const highReason = "1 high severity finding: the policy blocks high findings.";
const mediumReason = "2 medium severity findings: the policy requires review for medium findings.";

describe("release policy precedence", () => {
  it.each([
    ["no findings", {}, "allowed", []],
    ["unlisted severities", { low: 3, informational: 1, optimization: 1 }, "allowed", []],
    ["a review severity", { medium: 2 }, "review_required", [mediumReason]],
    ["a blocking severity", { high: 1 }, "blocked", [highReason]],
    ["block and review together", { high: 1, medium: 2 }, "blocked", [highReason, mediumReason]],
  ] as const)("[AC-M4.3.F02-01] %s", (_name, counts, decision, reasons) => {
    expect(evaluatePolicyRules(defaults, { ...none, ...counts })).toEqual({ decision, reasons });
  });

  it("[AC-M4.3.F02-01] blocking wins when a severity is in both lists", () => {
    const rules = { blockOnSeverities: ["high"], reviewOnSeverities: ["high"] } as const;
    expect(evaluatePolicyRules(rules, { ...none, high: 1 })).toEqual({
      decision: "blocked",
      reasons: [highReason],
    });
  });

  it("[AC-M4.3.F02-01] empty rule lists allow every finding", () => {
    const rules = { blockOnSeverities: [], reviewOnSeverities: [] };
    expect(evaluatePolicyRules(rules, { ...none, high: 5 }).decision).toBe("allowed");
  });
});
