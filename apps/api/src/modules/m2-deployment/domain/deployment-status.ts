// SM-7 Deployment attempt status and stage transitions (ADR-025 rule 3, Shared-Enums #39-41).
import type {
  DeploymentFailureReason,
  DeploymentStage,
  DeploymentStatus,
} from "@chainops/contracts";

export interface DeploymentAttemptState {
  readonly status: DeploymentStatus;
  readonly stage: DeploymentStage | null;
  readonly failureReason?: DeploymentFailureReason | null;
}

const ALLOWED_STATUS_TRANSITIONS: Readonly<
  Record<DeploymentStatus, ReadonlySet<DeploymentStatus>>
> = {
  pending: new Set(["pending", "confirmed", "failed", "unknown"]),
  unknown: new Set(["confirmed", "failed"]),
  confirmed: new Set(),
  failed: new Set(),
};

/** Pure status-level transition check (ADR-025 rule 3.1). */
export function canTransition(from: DeploymentStatus, to: DeploymentStatus): boolean {
  return ALLOWED_STATUS_TRANSITIONS[from].has(to);
}

/** Full attempt state transition check covering status, stage, and failure reason (ADR-025 rule 3). */
export function canTransitionAttempt(
  from: DeploymentAttemptState,
  to: DeploymentAttemptState,
): boolean {
  if (!canTransition(from.status, to.status)) return false;

  if (from.status === "pending") {
    if (from.stage === null) return false;
    if (to.status === "pending") {
      if (to.failureReason != null) return false;
      return (
        (from.stage === "queued" && to.stage === "submitted") ||
        (from.stage === "submitted" && to.stage === "confirming")
      );
    }
    if (to.stage !== null) return false;
    if (to.status === "confirmed") {
      return from.stage === "confirming" && to.failureReason == null;
    }
    if (to.status === "unknown") {
      return (
        (from.stage === "submitted" || from.stage === "confirming") && to.failureReason == null
      );
    }
    // to.status === "failed"
    if (from.stage === "queued") {
      return to.failureReason === "blocked_before_signing" || to.failureReason === "signing_failed";
    }
    return to.failureReason === "reverted";
  }

  if (from.status === "unknown") {
    if (from.stage !== null || to.stage !== null) return false;
    if (to.status === "confirmed") return to.failureReason == null;
    if (to.status === "failed") {
      return to.failureReason === "reverted" || to.failureReason === "dropped_or_replaced";
    }
    return false;
  }

  return false;
}
