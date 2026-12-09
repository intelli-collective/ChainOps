import type { PolicyDecision, RunOutcome, StageName } from "@chainops/contracts";

/** ADR-026 r2: infrastructure/limit failures override ordinary tool failures. */
export function stageOutcome(input: {
  name: StageName;
  status: "passed" | "failed";
  outcome?: RunOutcome;
  policyDecision?: PolicyDecision;
}): RunOutcome | undefined {
  if (input.name === "cleanup") return undefined;
  if (input.outcome === "cancelled" || input.outcome === "execution_error") return input.outcome;
  if (input.status === "failed") {
    if (input.name === "build") return "compile_failed";
    if (input.name === "test") return "test_failed";
    return "execution_error";
  }
  if (input.name !== "policy") return undefined;
  if (input.policyDecision === "blocked") return "policy_blocked";
  if (input.policyDecision === "allowed" || input.policyDecision === "review_required")
    return "passed";
  return "execution_error";
}
