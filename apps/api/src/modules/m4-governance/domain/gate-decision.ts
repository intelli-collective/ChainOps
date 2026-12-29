import type { GateDenialReason, m4 } from "@chainops/contracts";

// Declaration order of GateDenialReason (contracts.d.ts; ADR-022 rule 8.2).
const order: ReadonlyArray<GateDenialReason> = [
  "NO_APPROVAL_ENTRY",
  "NOT_RELEASE_BRANCH",
  "POLICY_BLOCKED",
  "POLICY_EVALUATION_MISSING",
  "APPROVAL_PENDING",
  "APPROVAL_REJECTED",
  "AUTO_APPROVAL_LOCAL_ONLY",
];

/**
 * Governance-only eligibility (ADR-022 rules 2.5, 8). `view` is the validated C-011 view of the
 * persisted rows, or undefined when the run has no governance data at all.
 * Returns every applicable reason in declaration order; an empty list means allowed.
 */
export function gateDenialReasons(
  branch: string,
  target: m4.GateTarget,
  view: m4.RunGovernanceView | undefined,
): ReadonlyArray<GateDenialReason> {
  const reasons = new Set<GateDenialReason>();
  if (branch !== "main") reasons.add("NOT_RELEASE_BRANCH");
  if (view === undefined || view.approvalStatus === null) {
    reasons.add("NO_APPROVAL_ENTRY");
    if (view === undefined || view.policyDecision === null) {
      reasons.add("POLICY_EVALUATION_MISSING");
    } else if (view.policyDecision === "blocked") {
      reasons.add("POLICY_BLOCKED");
    }
  } else {
    if (view.policyDecision === "blocked") reasons.add("POLICY_BLOCKED");
    if (view.approvalStatus === "pending_approval" && !view.closedByReevaluation) {
      reasons.add("APPROVAL_PENDING");
    }
    if (view.approvalStatus === "rejected") reasons.add("APPROVAL_REJECTED");
    if (view.approvalStatus === "approved") {
      if (view.approvalSource === null) reasons.add("NO_APPROVAL_ENTRY");
      else if (target === "sepolia" && view.approvalSource !== "human") {
        reasons.add("AUTO_APPROVAL_LOCAL_ONLY");
      }
    }
  }
  return order.filter((reason) => reasons.has(reason));
}
