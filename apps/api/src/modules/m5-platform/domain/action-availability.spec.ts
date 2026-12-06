import type { m5, PermissionDenyReason } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { ORG_READ_ONLY_ACTIONS, toActionAvailability } from "./action-availability.js";

const deny = (reason: PermissionDenyReason): m5.PermissionDecision => ({ allowed: false, reason });

describe("toActionAvailability (ADR-027 rule 5, Error-Codes §3.1)", () => {
  it("[AC-T-M5-013-03] an allowed action is shown with no reason", () => {
    expect(toActionAvailability("run.start", { allowed: true }, "member")).toEqual({
      action: "run.start",
      visibility: "shown",
      reason: null,
    });
  });

  it.each<[PermissionDenyReason, "disabled" | "hidden"]>([
    ["ROLE_INSUFFICIENT", "hidden"],
    ["NOT_ON_APPROVER_LIST", "hidden"],
    ["OWNER_PROTECTED", "hidden"],
    ["SELF_APPROVAL_DISABLED", "disabled"],
    ["PROJECT_ARCHIVED", "disabled"],
    ["OWNER_MUST_TRANSFER", "disabled"],
    ["SOLE_PM", "disabled"],
    ["EMAIL_NOT_VERIFIED", "disabled"],
  ])("[AC-T-M5-013-03] %s is %s, with the reason code for the UI", (reason, visibility) => {
    const result = toActionAvailability("run.start", deny(reason), "member");
    expect(result.visibility).toBe(visibility);
    expect(result.reason?.code).toBe(reason);
    expect(result.reason?.message).toBeTruthy();
  });

  it("[AC-T-M5-013-03] Owner/Admin see a PM-only setting disabled with the PM message, not hidden", () => {
    for (const role of ["owner", "admin"] as const) {
      expect(toActionAvailability("policy.edit", deny("ROLE_INSUFFICIENT"), role)).toEqual({
        action: "policy.edit",
        visibility: "disabled",
        reason: { code: "ROLE_INSUFFICIENT", message: "Only the project PM can change this." },
      });
    }
  });

  it("[AC-T-M5-013-03] a Member never gets the read-only exception, and other actions stay hidden", () => {
    expect(
      toActionAvailability("policy.edit", deny("ROLE_INSUFFICIENT"), "member").visibility,
    ).toBe("hidden");
    expect(toActionAvailability("run.start", deny("ROLE_INSUFFICIENT"), "owner").visibility).toBe(
      "hidden",
    );
  });

  it("[AC-T-M5-013-03] the read-only list is exactly the catalogue's O/A 'R' project actions", () => {
    expect([...ORG_READ_ONLY_ACTIONS].sort()).toEqual(
      [
        "environment.edit",
        "pipeline.configure",
        "policy.edit",
        "policy.requireHumanApproval.edit",
        "project.approverList.edit",
        "project.selfApproval.edit",
        "wallet.manage",
      ].sort(),
    );
  });

  it("[AC-T-M5-013-03] a denial never becomes 'shown'", () => {
    const reasons: PermissionDenyReason[] = [
      "NOT_AUTHENTICATED",
      "NOT_ORG_MEMBER",
      "NOT_PROJECT_MEMBER",
      "SYSTEM_ACTION_NOT_ALLOWED",
      "PROJECT_NOT_FOUND",
      "ROLE_INSUFFICIENT",
    ];
    for (const reason of reasons) {
      expect(toActionAvailability("run.start", deny(reason), "admin").visibility).not.toBe("shown");
    }
  });
});
