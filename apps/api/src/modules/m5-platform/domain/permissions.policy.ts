// Pure permission decision (ADR-020 rules 1–5; Permission-Catalogue §1 order of checks).
// No I/O: the facade loads the facts, this file decides. Default-deny: an action that is not in
// the catalogue, or a check that has no fact to pass on, is refused.
import type {
  ErrorCode,
  m5,
  OrgRole,
  PermissionDenyReason,
  ProjectRole,
  SystemComponent,
  UserId,
} from "@chainops/contracts";
import { systemActionRule, userActionRule } from "./permissions.matrix.js";

/** The project as `can()` sees it; undefined = missing, deleted, or in a deleted organization. */
export interface ProjectFacts {
  readonly archived: boolean;
  readonly allowSelfApproval: boolean;
}

/** Everything `decide()` needs about a user actor and the resource. Loaded live (rule 1.5). */
export interface UserFacts {
  /** K1: undefined when the user row does not exist. */
  readonly user?: { readonly emailVerified: boolean };
  /** Install setting `CHAINOPS_EMAIL_VERIFICATION=required` (K2). */
  readonly emailVerificationRequired: boolean;
  /** `ctx` and the resource name different organizations or projects (ADR-020 rule 7.2). */
  readonly scopeMismatch?: "org" | "project";
  /** The resource names a project (`resource.projectId`, or the project itself). */
  readonly projectRequested: boolean;
  readonly project?: ProjectFacts;
  readonly orgRole?: OrgRole;
  readonly projectRole?: ProjectRole;
  /** K8: the actor is on the project's run-approver list. */
  readonly onApproverList: boolean;
  /** K11: the organization's Owner. */
  readonly ownerUserId?: UserId;
  /** K10 facts, each computed only when the action needs it. */
  readonly targetIsSolePmInOrg: boolean;
  readonly actorIsSolePmInOrg: boolean;
  readonly targetIsSolePmInProject: boolean;
}

export interface SystemFacts {
  readonly scopeMismatch?: "org" | "project";
  readonly projectRequested: boolean;
  readonly project?: ProjectFacts;
  readonly orgAlive: boolean;
}

const ALLOW: m5.PermissionDecision = { allowed: true };
const deny = (reason: PermissionDenyReason): m5.PermissionDecision => ({ allowed: false, reason });

/**
 * K-order: K1 → K2 → K7 → K3 → K4 → K5 → K8 → K9 → K11/K12/K10 → K6. First failing check wins.
 * ASSUMPTION: an action code outside the catalogue → ROLE_INSUFFICIENT (default-deny).
 */
export function decideForUser(
  actorUserId: UserId,
  action: string,
  facts: UserFacts,
  attrs: m5.PermissionAttrs = {},
): m5.PermissionDecision {
  if (systemActionRule(action)) return deny("SYSTEM_ACTION_NOT_ALLOWED"); // K17
  const rule = userActionRule(action);
  if (!rule) return deny("ROLE_INSUFFICIENT");

  // K1, K2
  if (!facts.user) return deny("NOT_AUTHENTICATED");
  if (rule.requiresVerifiedEmail && facts.emailVerificationRequired && !facts.user.emailVerified) {
    return deny("EMAIL_NOT_VERIFIED");
  }
  if (rule.scope === "account") return ALLOW;

  // Scope (ADR-020 rule 7.2): a resource outside ctx's organization or project is not found.
  if (facts.scopeMismatch === "org") return deny("NOT_ORG_MEMBER");
  if (facts.scopeMismatch === "project") return deny("PROJECT_NOT_FOUND");

  const projectScoped = rule.scope === "project" || facts.projectRequested;
  // K7: tombstoned or missing project. A project action without a project fails closed here.
  if (projectScoped && !facts.project) return deny("PROJECT_NOT_FOUND");
  // K3
  if (!facts.orgRole) return deny("NOT_ORG_MEMBER");
  const ownerOrAdmin = facts.orgRole === "owner" || facts.orgRole === "admin";
  // K4: a project role, or Owner/Admin (Yes* option C: they see every project of the org).
  if (projectScoped && !facts.projectRole && !ownerOrAdmin) return deny("NOT_PROJECT_MEMBER");
  // K5: org roles and project roles add up.
  const byOrgRole = rule.orgRoles.includes(facts.orgRole);
  const byProjectRole =
    projectScoped &&
    facts.projectRole !== undefined &&
    rule.projectRoles.includes(facts.projectRole);
  if (!byOrgRole && !byProjectRole) return deny("ROLE_INSUFFICIENT");

  let isSelfApproval: boolean | undefined;
  if (rule.approval) {
    // K8: a Developer must be on the run-approver list; the PM always may (ADR-020 rule 3.3).
    if (facts.projectRole === "developer" && !facts.onApproverList) {
      return deny("NOT_ON_APPROVER_LIST");
    }
    // K9: the run's initiator needs the project's self-approval option.
    isSelfApproval = attrs.runInitiatorUserId === actorUserId;
    if (isSelfApproval && !facts.project?.allowSelfApproval) return deny("SELF_APPROVAL_DISABLED");
  }

  // K11, K12, K10
  if (
    rule.ownerProtected &&
    attrs.targetUserId !== undefined &&
    attrs.targetUserId === facts.ownerUserId
  ) {
    return deny("OWNER_PROTECTED");
  }
  if (rule.ownerMustTransfer && facts.orgRole === "owner") return deny("OWNER_MUST_TRANSFER");
  if (rule.solePm === "actorInOrg" && facts.actorIsSolePmInOrg) return deny("SOLE_PM");
  if (attrs.targetUserId !== undefined) {
    if (rule.solePm === "targetInOrg" && facts.targetIsSolePmInOrg) return deny("SOLE_PM");
    if (rule.solePm === "targetInProject" && facts.targetIsSolePmInProject) return deny("SOLE_PM");
  }

  // K6
  if (rule.mutatesProject && facts.project?.archived) return deny("PROJECT_ARCHIVED");
  return isSelfApproval === undefined ? ALLOW : { allowed: true, isSelfApproval };
}

/** K17 + the lifecycle column of catalogue §5 (ADR-020 rules 3.6, 6.3). */
export function decideForSystem(
  component: SystemComponent,
  action: string,
  facts: SystemFacts,
): m5.PermissionDecision {
  const rule = systemActionRule(action);
  if (!rule || !rule.components.includes(component)) return deny("SYSTEM_ACTION_NOT_ALLOWED");
  if (facts.scopeMismatch === "org") return deny("NOT_ORG_MEMBER");
  if (facts.scopeMismatch === "project") return deny("PROJECT_NOT_FOUND");
  if (rule.lifecycle === "orgAlive" && !facts.orgAlive) return deny("PROJECT_NOT_FOUND");
  if (rule.lifecycle === "refuseArchived" && facts.projectRequested) {
    if (!facts.project) return deny("PROJECT_NOT_FOUND");
    if (facts.project.archived) return deny("PROJECT_ARCHIVED");
  }
  return ALLOW;
}

/** Top-level HTTP error code for a refusal (Error-Codes.md §3.1). */
export const DENY_REASON_ERROR_CODES: Readonly<Record<PermissionDenyReason, ErrorCode>> = {
  NOT_AUTHENTICATED: "PLATFORM_NOT_AUTHENTICATED",
  EMAIL_NOT_VERIFIED: "M5_EMAIL_NOT_VERIFIED",
  NOT_ORG_MEMBER: "PLATFORM_NOT_FOUND",
  NOT_PROJECT_MEMBER: "PLATFORM_NOT_FOUND",
  ROLE_INSUFFICIENT: "M5_FORBIDDEN",
  NOT_ON_APPROVER_LIST: "M4_APPROVAL_NOT_ALLOWED",
  SELF_APPROVAL_DISABLED: "M4_APPROVAL_NOT_ALLOWED",
  PROJECT_ARCHIVED: "M5_PROJECT_ARCHIVED",
  OWNER_PROTECTED: "M5_FORBIDDEN",
  OWNER_MUST_TRANSFER: "M5_FORBIDDEN",
  SOLE_PM: "M5_SOLE_PM",
  // Not user-facing: the job fails (Error-Codes §3.1).
  SYSTEM_ACTION_NOT_ALLOWED: "M5_FORBIDDEN",
  PROJECT_NOT_FOUND: "M5_PROJECT_NOT_FOUND",
};
