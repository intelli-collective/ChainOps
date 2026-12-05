// The Permission Catalogue as data (docs/predev/04-Contracts/Permission-Catalogue.md §2–§5;
// ADR-020). One entry per action code. `decide()` in permissions.policy.ts reads only this table,
// so a catalogue change is a change here plus a row in the table-driven test.
import type { m5, OrgRole, ProjectRole, SystemComponent } from "@chainops/contracts";

/** Where the action applies: the organization, one project, or the actor's own account. */
export type ActionScope = "org" | "project" | "account";

/** Which sole-PM check (K10) the action runs when the affected person is known. */
export type SolePmCheck = "targetInOrg" | "actorInOrg" | "targetInProject";

export interface UserActionRule {
  readonly scope: ActionScope;
  /** Org roles that satisfy K5 (on project actions: the explicit Owner/Admin rows and reads). */
  readonly orgRoles: ReadonlyArray<OrgRole>;
  /** Project roles that satisfy K5. On `audit.view`, used only when a project is given. */
  readonly projectRoles: ReadonlyArray<ProjectRole>;
  /** K6: refused on an archived project with PROJECT_ARCHIVED (ADR-020 rule 5.1). */
  readonly mutatesProject: boolean;
  /** K2 applies (every user action except `invitation.accept`, whose row lists only K1). */
  readonly requiresVerifiedEmail: boolean;
  /** K8 + K9 (run.approve only). */
  readonly approval?: true;
  /** K11: the target must not be the Owner. */
  readonly ownerProtected?: true;
  /** K12: the Owner may not do it (must transfer first). */
  readonly ownerMustTransfer?: true;
  readonly solePm?: SolePmCheck;
}

const OA: ReadonlyArray<OrgRole> = ["owner", "admin"];
const ALL_ORG: ReadonlyArray<OrgRole> = ["owner", "admin", "member"];
const PM: ReadonlyArray<ProjectRole> = ["pm"];
const PM_DEV: ReadonlyArray<ProjectRole> = ["pm", "developer"];
const NONE_ORG: ReadonlyArray<OrgRole> = [];
const NONE_PROJECT: ReadonlyArray<ProjectRole> = [];

const org = (orgRoles: ReadonlyArray<OrgRole>, extra: Partial<UserActionRule> = {}) =>
  ({
    scope: "org",
    orgRoles,
    projectRoles: NONE_PROJECT,
    mutatesProject: false,
    requiresVerifiedEmail: true,
    ...extra,
  }) as const satisfies UserActionRule;

const project = (
  orgRoles: ReadonlyArray<OrgRole>,
  projectRoles: ReadonlyArray<ProjectRole>,
  mutatesProject: boolean,
  extra: Partial<UserActionRule> = {},
) =>
  ({
    scope: "project",
    orgRoles,
    projectRoles,
    mutatesProject,
    requiresVerifiedEmail: true,
    ...extra,
  }) as const satisfies UserActionRule;

/** Catalogue §2–§4: the 35 user actions. Row numbers are the catalogue's. */
export const USER_ACTION_RULES: Readonly<Record<m5.PermissionAction, UserActionRule>> = {
  // §2 organization scope
  "org.view": org(ALL_ORG), // 1
  "org.manage": org(OA, { ownerProtected: true }), // 2
  "org.github.manage": org(OA), // 3
  "org.member.remove": org(OA, { ownerProtected: true, solePm: "targetInOrg" }), // 4
  "org.leave": org(ALL_ORG, { ownerMustTransfer: true, solePm: "actorInOrg" }), // 5
  "org.transferOwnership": org(["owner"]), // 6
  "org.delete": org(["owner"]), // 7
  "project.create": org(OA), // 8
  "audit.view": org(OA, { projectRoles: PM }), // 9 (PM: own project only)
  // §3 project scope
  "project.view": project(OA, PM_DEV, false), // 10 (O/A read, Yes* C)
  "project.member.manage": project(OA, PM, true, { solePm: "targetInProject" }), // 11
  "project.settings.edit": project(NONE_ORG, PM, true), // 12
  "environment.edit": project(NONE_ORG, PM, true), // 13
  "wallet.manage": project(NONE_ORG, PM, true), // 14
  "policy.edit": project(NONE_ORG, PM, true), // 15
  "policy.requireHumanApproval.edit": project(NONE_ORG, PM, true), // 16
  "project.selfApproval.edit": project(NONE_ORG, PM, true), // 17
  "project.approverList.edit": project(NONE_ORG, PM, true), // 18
  "pipeline.configure": project(NONE_ORG, PM_DEV, true), // 19
  "buildVariable.manage": project(NONE_ORG, PM_DEV, true), // 20
  "run.start": project(NONE_ORG, PM_DEV, true), // 21
  "run.cancel": project(NONE_ORG, PM_DEV, true), // 22
  "run.rerun": project(NONE_ORG, PM_DEV, true), // 23
  "run.approve": project(NONE_ORG, PM_DEV, true, { approval: true }), // 24
  "finding.acknowledge": project(NONE_ORG, PM, true), // 25
  "deployment.request": project(NONE_ORG, PM_DEV, true), // 26
  "deployment.retrySync": project(NONE_ORG, PM_DEV, true), // 27
  "watcher.manage": project(NONE_ORG, PM_DEV, true), // 28
  "alertRule.manage": project(NONE_ORG, PM_DEV, true), // 29
  "alert.handle": project(NONE_ORG, PM_DEV, true), // 30
  "project.archive": project(OA, PM, false), // 31
  "project.restore": project(OA, PM, false), // 32
  "project.delete": project(OA, PM, false), // 33
  // §4 own account
  "account.self": {
    scope: "account",
    orgRoles: NONE_ORG,
    projectRoles: NONE_PROJECT,
    mutatesProject: false,
    requiresVerifiedEmail: true,
  }, // 34
  "invitation.accept": {
    scope: "account",
    orgRoles: NONE_ORG,
    projectRoles: NONE_PROJECT,
    mutatesProject: false,
    // ASSUMPTION: row 35 lists only K1; the e-mail match is checked by the accept command.
    requiresVerifiedEmail: false,
  }, // 35
};

/**
 * Lifecycle rule of a system action (catalogue §5, column "Lifecycle rule").
 * - `refuseArchived`: the project must exist, not be deleted, and not be archived.
 * - `orgAlive`: the organization must not be deleted.
 * - `none`: allowed while archived (finishing in-flight work, archive/delete effects, cleanup).
 */
export type SystemLifecycleRule = "refuseArchived" | "orgAlive" | "none";

export interface SystemActionRule {
  readonly components: ReadonlyArray<SystemComponent>;
  readonly lifecycle: SystemLifecycleRule;
}

/** Catalogue §5: the 20 system actions and the components allowed to perform them (K17). */
export const SYSTEM_ACTION_RULES: Readonly<Record<m5.SystemAction, SystemActionRule>> = {
  "system.github.syncStatus": { components: ["m1.github-webhook"], lifecycle: "orgAlive" },
  "system.run.execute": { components: ["m1.run-executor"], lifecycle: "refuseArchived" },
  "system.run.cancelForArchive": {
    components: ["m5.archive", "m1.run-executor"],
    lifecycle: "none",
  },
  "system.containers.sweep": { components: ["m1.orphan-sweeper"], lifecycle: "none" },
  "system.wallet.generate": { components: ["m1.wallet-generator"], lifecycle: "refuseArchived" },
  "system.deployment.submit": {
    components: ["m2.deployment-submitter"],
    lifecycle: "refuseArchived",
  },
  "system.deployment.confirm": { components: ["m2.deployment-confirmer"], lifecycle: "none" },
  "system.deployment.reconcile": { components: ["m2.reconciler"], lifecycle: "none" },
  "system.registry.sync": { components: ["m2.registry-sync"], lifecycle: "none" },
  // ASSUMPTION: one action covers pause (allowed while archived) and start/resume (refused); can()
  // can't tell them apart, so it allows both and M3 checks getLifecycle before a start or resume.
  "system.watcher.lifecycle": {
    components: ["m3.watcher-recovery", "m3.watcher", "m5.archive"],
    lifecycle: "none",
  },
  "system.watcher.run": { components: ["m3.watcher"], lifecycle: "refuseArchived" },
  "system.alert.evaluate": { components: ["m3.alert-evaluator"], lifecycle: "refuseArchived" },
  "system.run.autoApprove": { components: ["m4.auto-approval"], lifecycle: "refuseArchived" },
  "system.policy.reevaluate": { components: ["m4.reevaluation"], lifecycle: "refuseArchived" },
  "system.project.archiveEffects": { components: ["m5.archive"], lifecycle: "none" },
  "system.org.deleteEffects": { components: ["m5.org-delete"], lifecycle: "none" },
  "system.member.removalEffects": { components: ["m5.member-removal"], lifecycle: "none" },
  "system.notification.deliver": {
    components: ["m5.notification-delivery"],
    lifecycle: "none",
  },
  "system.email.send": { components: ["m5.email"], lifecycle: "none" },
  "system.maintenance.cleanup": { components: ["platform.maintenance"], lifecycle: "none" },
};

export function userActionRule(action: string): UserActionRule | undefined {
  return Object.hasOwn(USER_ACTION_RULES, action)
    ? USER_ACTION_RULES[action as m5.PermissionAction]
    : undefined;
}

export function systemActionRule(action: string): SystemActionRule | undefined {
  return Object.hasOwn(SYSTEM_ACTION_RULES, action)
    ? SYSTEM_ACTION_RULES[action as m5.SystemAction]
    : undefined;
}
