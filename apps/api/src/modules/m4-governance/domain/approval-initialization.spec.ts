import { describe, expect, it } from "vitest";
import { initialApproval, mayEnterApproval } from "./approval-initialization.js";

describe("[F-06] ADR-022 approval initialization", () => {
  it.each([
    ["passed", "main", true],
    ["passed", "feature/example", false],
    ["policy_blocked", "main", false],
    ["compile_failed", "main", false],
    ["test_failed", "main", false],
    ["cancelled", "main", false],
    ["execution_error", "main", false],
  ] as const)("%s on %s permits an entry: %s", (outcome, branch, eligible) => {
    expect(mayEnterApproval(outcome, branch)).toBe(eligible);
  });

  it.each([
    ["blocked", false, false, null],
    ["allowed", false, false, { status: "approved", source: "system" }],
    ["allowed", true, false, { status: "pending_approval", source: null }],
    ["review_required", true, false, { status: "pending_approval", source: null }],
    ["review_required", false, false, { status: "pending_approval", source: null }],
    ["allowed", false, true, { status: "pending_approval", source: null }],
  ] as const)(
    "%s with human approval %s and archived %s yields %j",
    (decision, requireHumanApproval, archived, expected) => {
      expect(initialApproval(decision, requireHumanApproval, archived)).toEqual(expected);
    },
  );
});
