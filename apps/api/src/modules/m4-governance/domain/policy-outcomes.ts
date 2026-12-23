// Per-rule outcomes for the policy panel (#538). The evaluator (policy-evaluation.ts) stays the one
// place that decides; this only explains a decision from the same rules and counts, so the panel
// can show which rule fired. A spec checks both always agree.
import { FINDING_SEVERITY_VALUES, type FindingSeverity, type m4 } from "@chainops/contracts";
import type { PolicySeverityRules } from "./policy-evaluation.js";

export interface RuleOutcome {
  readonly kind: "block" | "review";
  readonly severity: FindingSeverity;
  readonly count: number;
  /** True when this rule contributed to the decision. */
  readonly triggered: boolean;
}

/** One entry per configured rule, blocking rules first. A severity in both lists blocks only. */
export function ruleOutcomes(
  rules: PolicySeverityRules,
  counts: m4.FindingCounts,
): readonly RuleOutcome[] {
  const ordered = (list: readonly FindingSeverity[]) =>
    FINDING_SEVERITY_VALUES.filter((severity) => list.includes(severity));
  const blocking = ordered(rules.blockOnSeverities).map((severity): RuleOutcome => ({
    kind: "block",
    severity,
    count: counts[severity],
    triggered: counts[severity] > 0,
  }));
  const review = ordered(rules.reviewOnSeverities).map((severity): RuleOutcome => ({
    kind: "review",
    severity,
    count: counts[severity],
    triggered: counts[severity] > 0 && !rules.blockOnSeverities.includes(severity),
  }));
  return [...blocking, ...review];
}
