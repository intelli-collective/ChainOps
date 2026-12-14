import type {
  ApprovalSource,
  ApprovalStatus,
  PolicyDecision,
  RunOutcome,
} from "@chainops/contracts";

type InitialApproval =
  | { readonly status: Extract<ApprovalStatus, "pending_approval">; readonly source: null }
  | {
      readonly status: Extract<ApprovalStatus, "approved">;
      readonly source: Extract<ApprovalSource, "system">;
    }
  | null;

export function mayEnterApproval(outcome: RunOutcome, branch: string): boolean {
  return outcome === "passed" && branch === "main";
}

export function initialApproval(
  decision: PolicyDecision,
  requireHumanApproval: boolean,
  archived: boolean,
): InitialApproval {
  if (decision === "blocked") return null;
  if (decision === "allowed" && !requireHumanApproval && !archived) {
    return { status: "approved", source: "system" };
  }
  return { status: "pending_approval", source: null };
}
