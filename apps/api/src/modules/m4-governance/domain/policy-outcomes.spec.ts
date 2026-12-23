import { FINDING_SEVERITY_VALUES, type FindingSeverity, type m4 } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { evaluatePolicyRules } from "./policy-evaluation.js";
import { ruleOutcomes } from "./policy-outcomes.js";

const none: m4.FindingCounts = { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 };
const defaults = { blockOnSeverities: ["high"], reviewOnSeverities: ["medium"] } as const;

describe("policy rule outcomes", () => {
  it("[#538] lists each configured rule with its count and whether it fired", () => {
    expect(ruleOutcomes(defaults, { ...none, high: 1, medium: 2, low: 4 })).toEqual([
      { kind: "block", severity: "high", count: 1, triggered: true },
      { kind: "review", severity: "medium", count: 2, triggered: true },
    ]);
  });

  it("[#538] a severity in both lists only blocks", () => {
    const rules = { blockOnSeverities: ["high"], reviewOnSeverities: ["high"] } as const;
    expect(ruleOutcomes(rules, { ...none, high: 1 })).toEqual([
      { kind: "block", severity: "high", count: 1, triggered: true },
      { kind: "review", severity: "high", count: 1, triggered: false },
    ]);
  });

  it("[#538] a rule with no matching findings did not fire", () => {
    expect(ruleOutcomes(defaults, none).every((rule) => !rule.triggered)).toBe(true);
  });

  it("[#538] agrees with the evaluator for every rule and count combination", () => {
    const subsets = (values: readonly FindingSeverity[]) =>
      values.reduce<FindingSeverity[][]>((all, v) => [...all, ...all.map((s) => [...s, v])], [[]]);
    const present = [0, 1, 3];
    for (const blockOn of subsets(FINDING_SEVERITY_VALUES)) {
      for (const reviewOn of subsets(FINDING_SEVERITY_VALUES)) {
        for (const high of present) {
          for (const medium of present) {
            const counts = { ...none, high, medium, low: 1 };
            const rules = { blockOnSeverities: blockOn, reviewOnSeverities: reviewOn };
            const fired = ruleOutcomes(rules, counts).filter((rule) => rule.triggered);
            const decision = fired.some((rule) => rule.kind === "block")
              ? "blocked"
              : fired.length > 0
                ? "review_required"
                : "allowed";
            expect(decision).toBe(evaluatePolicyRules(rules, counts).decision);
          }
        }
      }
    }
  });
});
