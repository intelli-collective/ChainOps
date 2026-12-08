import { describe, expect, it } from "vitest";
import { canTransition, canTransitionAttempt } from "./deployment-status.js";

describe("deployment-status transitions (SM-7 / ADR-025 r3)", () => {
  it("[AC-T-M2-002] allows valid DeploymentStatus transitions and refuses transitions out of final states", () => {
    expect(canTransition("pending", "pending")).toBe(true);
    expect(canTransition("pending", "confirmed")).toBe(true);
    expect(canTransition("pending", "failed")).toBe(true);
    expect(canTransition("pending", "unknown")).toBe(true);
    expect(canTransition("unknown", "confirmed")).toBe(true);
    expect(canTransition("unknown", "failed")).toBe(true);

    expect(canTransition("unknown", "pending")).toBe(false);
    expect(canTransition("unknown", "unknown")).toBe(false);
    for (const finalStatus of ["confirmed", "failed"] as const) {
      for (const target of ["pending", "confirmed", "failed", "unknown"] as const) {
        expect(canTransition(finalStatus, target)).toBe(false);
      }
    }
  });

  it("[AC-T-M2-002] allows every ADR-025 r3 stage and outcome transition", () => {
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "queued" },
        { status: "pending", stage: "submitted" },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "submitted" },
        { status: "pending", stage: "confirming" },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "confirming" },
        { status: "confirmed", stage: null },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "queued" },
        { status: "failed", stage: null, failureReason: "blocked_before_signing" },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "queued" },
        { status: "failed", stage: null, failureReason: "signing_failed" },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "submitted" },
        { status: "failed", stage: null, failureReason: "reverted" },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "confirming" },
        { status: "failed", stage: null, failureReason: "reverted" },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "submitted" },
        { status: "unknown", stage: null },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "confirming" },
        { status: "unknown", stage: null },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "unknown", stage: null },
        { status: "confirmed", stage: null },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "unknown", stage: null },
        { status: "failed", stage: null, failureReason: "reverted" },
      ),
    ).toBe(true);
    expect(
      canTransitionAttempt(
        { status: "unknown", stage: null },
        { status: "failed", stage: null, failureReason: "dropped_or_replaced" },
      ),
    ).toBe(true);
  });

  it("[AC-T-M2-002] refuses skipped stages, invalid failure reasons, and transitions from final states", () => {
    // Cannot skip submitted or jump queued -> confirmed/unknown
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "queued" },
        { status: "pending", stage: "confirming" },
      ),
    ).toBe(false);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "queued" },
        { status: "confirmed", stage: null },
      ),
    ).toBe(false);
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "queued" },
        { status: "unknown", stage: null },
      ),
    ).toBe(false);
    // Cannot regress confirming -> submitted
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "confirming" },
        { status: "pending", stage: "submitted" },
      ),
    ).toBe(false);
    // Cannot confirm directly from submitted without confirming
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "submitted" },
        { status: "confirmed", stage: null },
      ),
    ).toBe(false);
    // Invalid failure reasons for stage
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "queued" },
        { status: "failed", stage: null, failureReason: "reverted" },
      ),
    ).toBe(false);
    expect(
      canTransitionAttempt(
        { status: "unknown", stage: null },
        { status: "failed", stage: null, failureReason: "signing_failed" },
      ),
    ).toBe(false);
    // Non-null stage on final/unknown status
    expect(
      canTransitionAttempt(
        { status: "pending", stage: "confirming" },
        { status: "confirmed", stage: "confirming" },
      ),
    ).toBe(false);
    // Terminal states cannot transition
    expect(
      canTransitionAttempt(
        { status: "confirmed", stage: null },
        { status: "failed", stage: null, failureReason: "reverted" },
      ),
    ).toBe(false);
    expect(
      canTransitionAttempt(
        { status: "failed", stage: null, failureReason: "reverted" },
        { status: "confirmed", stage: null },
      ),
    ).toBe(false);
  });
});
