// Release policy precedence (ADR-022 rule 5.2): Blocked > Review required > Allowed.
import {
  FINDING_SEVERITY_VALUES,
  type m4,
  type FindingSeverity,
  type PolicyDecision,
} from "@chainops/contracts";

export interface PolicySeverityRules {
  readonly blockOnSeverities: ReadonlyArray<FindingSeverity>;
  readonly reviewOnSeverities: ReadonlyArray<FindingSeverity>;
}

export interface PolicyOutcome {
  readonly decision: PolicyDecision;
  readonly reasons: readonly string[];
}

export function evaluatePolicyRules(
  rules: PolicySeverityRules,
  counts: m4.FindingCounts,
): PolicyOutcome {
  const blocking: string[] = [];
  const review: string[] = [];
  for (const severity of FINDING_SEVERITY_VALUES) {
    const count = counts[severity];
    if (count === 0) continue;
    const found = `${count} ${severity} severity finding${count === 1 ? "" : "s"}`;
    if (rules.blockOnSeverities.includes(severity)) {
      blocking.push(`${found}: the policy blocks ${severity} findings.`);
    } else if (rules.reviewOnSeverities.includes(severity)) {
      review.push(`${found}: the policy requires review for ${severity} findings.`);
    }
  }
  const decision =
    blocking.length > 0 ? "blocked" : review.length > 0 ? "review_required" : "allowed";
  return { decision, reasons: [...blocking, ...review] };
}
