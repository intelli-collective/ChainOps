// Hide or disable (ADR-027 rule 5, IMP-M5-006; Error-Codes.md §3.1 last column). Pure: turns one
// `can()` answer into what the shell shows. The backend still checks every action (rule 5.3).
import type { m5, OrgRole, PermissionDenyReason, Reason } from "@chainops/contracts";

type Visibility = m5.ActionAvailability["visibility"];

/** UI messages from Error-Codes.md §3.1. Reasons that never reach the UI have none. */
const REASON_MESSAGES: Readonly<Partial<Record<PermissionDenyReason, string>>> = {
  EMAIL_NOT_VERIFIED: "Verify your e-mail address to continue.",
  ROLE_INSUFFICIENT: "Your role in this project doesn't allow this.",
  NOT_ON_APPROVER_LIST: "Only the PM and listed run approvers can approve runs.",
  SELF_APPROVAL_DISABLED: "Self-approval is off for this project.",
  PROJECT_ARCHIVED: "This project is archived and read-only.",
  OWNER_PROTECTED: "The organization Owner can't be removed.",
  OWNER_MUST_TRANSFER: "Transfer ownership before leaving.",
  SOLE_PM: "This person is the only PM of a project. Assign another PM first.",
};

/**
 * Error-Codes §3.1 "Hide or disable" column. `disabled` = a state blocks it now; `hidden` = the
 * role can never do it. A "—" row (not found, not signed in, system) is not an availability: the
 * endpoint answers 404 or 401 before it gets here, so it is hidden if it ever does.
 */
const VISIBILITY_BY_REASON: Readonly<Record<PermissionDenyReason, Visibility>> = {
  NOT_AUTHENTICATED: "hidden",
  EMAIL_NOT_VERIFIED: "disabled",
  NOT_ORG_MEMBER: "hidden",
  NOT_PROJECT_MEMBER: "hidden",
  ROLE_INSUFFICIENT: "hidden",
  NOT_ON_APPROVER_LIST: "hidden",
  SELF_APPROVAL_DISABLED: "disabled",
  PROJECT_ARCHIVED: "disabled",
  OWNER_PROTECTED: "hidden",
  OWNER_MUST_TRANSFER: "disabled",
  SOLE_PM: "disabled",
  SYSTEM_ACTION_NOT_ALLOWED: "hidden",
  PROJECT_NOT_FOUND: "hidden",
};

/**
 * ASSUMPTION: the "Owner/Admin read-only" exception in Error-Codes §3.1 covers the project
 * actions whose Owner and Admin columns read "R" in Permission-Catalogue §3 (rows 13–19): the
 * org roles see the setting but cannot change it. For them `ROLE_INSUFFICIENT` is disabled with
 * the PM message instead of hidden. If the list is wrong, a setting is hidden or shown disabled
 * for Owner/Admin; nothing is ever allowed that `can()` refused.
 */
export const ORG_READ_ONLY_ACTIONS: ReadonlySet<m5.PermissionAction> = new Set<m5.PermissionAction>(
  [
    "environment.edit",
    "wallet.manage",
    "policy.edit",
    "policy.requireHumanApproval.edit",
    "project.selfApproval.edit",
    "project.approverList.edit",
    "pipeline.configure",
  ],
);

const PM_ONLY_MESSAGE = "Only the project PM can change this.";

export function toActionAvailability(
  action: m5.PermissionAction,
  decision: m5.PermissionDecision,
  orgRole: OrgRole,
): m5.ActionAvailability {
  if (decision.allowed) return { action, visibility: "shown", reason: null };
  const code = decision.reason;
  if (code === "ROLE_INSUFFICIENT" && orgRole !== "member" && ORG_READ_ONLY_ACTIONS.has(action)) {
    return {
      action,
      visibility: "disabled",
      reason: { code, message: PM_ONLY_MESSAGE } satisfies Reason<PermissionDenyReason>,
    };
  }
  const message = REASON_MESSAGES[code];
  return {
    action,
    visibility: VISIBILITY_BY_REASON[code],
    reason: message === undefined ? null : { code, message },
  };
}
