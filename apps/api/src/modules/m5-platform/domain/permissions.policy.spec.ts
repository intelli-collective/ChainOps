// Table-driven test of the permission policy against every row of the Permission Catalogue
// (docs/predev/04-Contracts/Permission-Catalogue.md §2–§5; ADR-020 Verification).
// Expected values are copied from the catalogue's role columns, not from permissions.matrix.ts.
import type {
  m5,
  OrgRole,
  PermissionDenyReason,
  ProjectRole,
  SystemComponent,
  UserId,
} from "@chainops/contracts";
import { SYSTEM_COMPONENT_VALUES } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { SYSTEM_ACTION_RULES, USER_ACTION_RULES } from "./permissions.matrix.js";
import {
  decideForSystem,
  decideForUser,
  type SystemFacts,
  type UserFacts,
} from "./permissions.policy.js";

const ACTOR = "019ae000-0000-7000-8000-000000000105" as UserId;
const OTHER = "019ae000-0000-7000-8000-000000000199" as UserId;
const OWNER = "019ae000-0000-7000-8000-000000000101" as UserId;

type Role = "O" | "A" | "M" | "PM" | "Dev" | "LDev";
const ROLES: ReadonlyArray<Role> = ["O", "A", "M", "PM", "Dev", "LDev"];

const ROLE_FACTS: Record<Role, { orgRole: OrgRole; projectRole?: ProjectRole; listed?: boolean }> =
  {
    O: { orgRole: "owner" },
    A: { orgRole: "admin" },
    M: { orgRole: "member" },
    PM: { orgRole: "member", projectRole: "pm" },
    Dev: { orgRole: "member", projectRole: "developer" },
    LDev: { orgRole: "member", projectRole: "developer", listed: true },
  };

function facts(role: Role | "outsider", overrides: Partial<UserFacts> = {}): UserFacts {
  const r = role === "outsider" ? undefined : ROLE_FACTS[role];
  return {
    user: { emailVerified: true },
    emailVerificationRequired: false,
    projectRequested: true,
    project: { archived: false, allowSelfApproval: false },
    ...(r === undefined ? {} : { orgRole: r.orgRole }),
    ...(r?.projectRole === undefined ? {} : { projectRole: r.projectRole }),
    onApproverList: r?.listed ?? false,
    ownerUserId: OWNER,
    targetIsSolePmInOrg: false,
    actorIsSolePmInOrg: false,
    targetIsSolePmInProject: false,
    ...overrides,
  };
}

/** A copy of `value` without `key` (a fact that is missing, e.g. a deleted project). */
function without<T extends object, K extends keyof T>(value: T, key: K): Omit<T, K> {
  return Object.fromEntries(Object.entries(value).filter(([name]) => name !== key)) as Omit<T, K>;
}

const orgFacts = (role: Role | "outsider", overrides: Partial<UserFacts> = {}) => {
  return without(facts(role, { projectRequested: false, ...overrides }), "project");
};

/** "ok" = allowed; otherwise the reason. Columns O, A, M, PM, Dev, LDev. */
type Expect = "ok" | PermissionDenyReason;
const RI = "ROLE_INSUFFICIENT";
const NPM = "NOT_PROJECT_MEMBER";

// Catalogue §3 (rows 10–33), active project.
const PROJECT_ROWS: ReadonlyArray<[m5.PermissionAction, Expect[]]> = [
  ["project.view", ["ok", "ok", NPM, "ok", "ok", "ok"]],
  ["project.member.manage", ["ok", "ok", NPM, "ok", RI, RI]],
  ["project.settings.edit", [RI, RI, NPM, "ok", RI, RI]],
  ["environment.edit", [RI, RI, NPM, "ok", RI, RI]],
  ["wallet.manage", [RI, RI, NPM, "ok", RI, RI]],
  ["policy.edit", [RI, RI, NPM, "ok", RI, RI]],
  ["policy.requireHumanApproval.edit", [RI, RI, NPM, "ok", RI, RI]],
  ["project.selfApproval.edit", [RI, RI, NPM, "ok", RI, RI]],
  ["project.approverList.edit", [RI, RI, NPM, "ok", RI, RI]],
  ["pipeline.configure", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["buildVariable.manage", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["run.start", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["run.cancel", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["run.rerun", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["run.approve", [RI, RI, NPM, "ok", "NOT_ON_APPROVER_LIST", "ok"]],
  ["finding.acknowledge", [RI, RI, NPM, "ok", RI, RI]],
  ["deployment.request", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["deployment.retrySync", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["watcher.manage", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["alertRule.manage", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["alert.handle", [RI, RI, NPM, "ok", "ok", "ok"]],
  ["project.archive", ["ok", "ok", NPM, "ok", RI, RI]],
  ["project.restore", ["ok", "ok", NPM, "ok", RI, RI]],
  ["project.delete", ["ok", "ok", NPM, "ok", RI, RI]],
];

/** Catalogue column "mutatesProject" for rows 10–33. */
const MUTATES: ReadonlySet<m5.PermissionAction> = new Set(
  PROJECT_ROWS.map(([action]) => action).filter(
    (a) => !["project.view", "project.archive", "project.restore", "project.delete"].includes(a),
  ),
);

// Catalogue §2 (rows 1–9), organization scope, no target.
const ORG_ROWS: ReadonlyArray<[m5.PermissionAction, Expect[]]> = [
  ["org.view", ["ok", "ok", "ok", "ok", "ok", "ok"]],
  ["org.manage", ["ok", "ok", RI, RI, RI, RI]],
  ["org.github.manage", ["ok", "ok", RI, RI, RI, RI]],
  ["org.member.remove", ["ok", "ok", RI, RI, RI, RI]],
  ["org.leave", ["OWNER_MUST_TRANSFER", "ok", "ok", "ok", "ok", "ok"]],
  ["org.transferOwnership", ["ok", RI, RI, RI, RI, RI]],
  ["org.delete", ["ok", RI, RI, RI, RI, RI]],
  ["project.create", ["ok", "ok", RI, RI, RI, RI]],
  ["audit.view", ["ok", "ok", RI, RI, RI, RI]],
];

function outcome(decision: m5.PermissionDecision): Expect {
  return decision.allowed ? "ok" : decision.reason;
}

describe("permission policy — catalogue rows × roles", () => {
  it("[AC-T-M5-007-01] the matrix has the 35 user and 20 system actions of the catalogue", () => {
    expect(Object.keys(USER_ACTION_RULES)).toHaveLength(35);
    expect(Object.keys(SYSTEM_ACTION_RULES)).toHaveLength(20);
    const covered = new Set([
      ...PROJECT_ROWS.map(([a]) => a),
      ...ORG_ROWS.map(([a]) => a),
      "account.self",
      "invitation.accept",
    ]);
    expect([...covered].sort()).toEqual(Object.keys(USER_ACTION_RULES).sort());
  });

  for (const [action, expected] of PROJECT_ROWS) {
    it(`[AC-T-M5-007-01] ${action}: O, A, M, PM, Dev, LDev on an active project`, () => {
      const got = ROLES.map((role) => outcome(decideForUser(ACTOR, action, facts(role))));
      expect(got).toEqual(expected);
    });

    it(`[AC-T-M5-007-01] ${action}: outsider → NOT_ORG_MEMBER, deleted project → PROJECT_NOT_FOUND`, () => {
      expect(outcome(decideForUser(ACTOR, action, facts("outsider")))).toBe("NOT_ORG_MEMBER");
      const deleted = without(facts("PM"), "project");
      expect(outcome(decideForUser(ACTOR, action, deleted))).toBe("PROJECT_NOT_FOUND");
    });

    it(`[AC-T-M5-007-01] ${action}: archived project (K6)`, () => {
      const archived = { project: { archived: true, allowSelfApproval: false } };
      const got = ROLES.map((role) => outcome(decideForUser(ACTOR, action, facts(role, archived))));
      const want = expected.map((e) =>
        e === "ok" && MUTATES.has(action) ? "PROJECT_ARCHIVED" : e,
      );
      expect(got).toEqual(want);
    });
  }

  for (const [action, expected] of ORG_ROWS) {
    it(`[AC-T-M5-007-01] ${action}: O, A, M, PM, Dev, LDev; outsider → NOT_ORG_MEMBER`, () => {
      const got = ROLES.map((role) => outcome(decideForUser(ACTOR, action, orgFacts(role))));
      expect(got).toEqual(expected);
      expect(outcome(decideForUser(ACTOR, action, orgFacts("outsider")))).toBe("NOT_ORG_MEMBER");
    });
  }

  it("[AC-T-M5-007-01] audit.view on one project: O, A and that project's PM only (row 9)", () => {
    const got = ROLES.map((role) => outcome(decideForUser(ACTOR, "audit.view", facts(role))));
    expect(got).toEqual(["ok", "ok", NPM, "ok", RI, RI]);
  });

  it("[AC-T-M5-007-01] account.self and invitation.accept: any signed-in user (rows 34–35)", () => {
    for (const action of ["account.self", "invitation.accept"] as const) {
      expect(outcome(decideForUser(ACTOR, action, facts("outsider")))).toBe("ok");
      const signedOut = without(facts("outsider"), "user");
      expect(outcome(decideForUser(ACTOR, action, signedOut))).toBe("NOT_AUTHENTICATED");
    }
  });
});

describe("permission policy — conditions K1–K12", () => {
  it("[K1] a user that no longer exists → NOT_AUTHENTICATED, before anything else", () => {
    const gone = without(facts("PM"), "user");
    expect(decideForUser(ACTOR, "run.start", gone)).toEqual({
      allowed: false,
      reason: "NOT_AUTHENTICATED",
    });
  });

  it("[K2] unverified e-mail is refused only when the install requires verification", () => {
    const unverified = { user: { emailVerified: false } };
    expect(outcome(decideForUser(ACTOR, "run.start", facts("PM", unverified)))).toBe("ok");
    const required = { ...unverified, emailVerificationRequired: true };
    expect(outcome(decideForUser(ACTOR, "run.start", facts("PM", required)))).toBe(
      "EMAIL_NOT_VERIFIED",
    );
    expect(outcome(decideForUser(ACTOR, "account.self", facts("PM", required)))).toBe(
      "EMAIL_NOT_VERIFIED",
    );
    // Row 35 lists only K1.
    expect(outcome(decideForUser(ACTOR, "invitation.accept", facts("PM", required)))).toBe("ok");
  });

  it("[ADR-020 r7.2] a resource outside ctx's organization or project is not found", () => {
    expect(
      outcome(decideForUser(ACTOR, "project.view", facts("PM", { scopeMismatch: "org" }))),
    ).toBe("NOT_ORG_MEMBER");
    expect(
      outcome(decideForUser(ACTOR, "project.view", facts("PM", { scopeMismatch: "project" }))),
    ).toBe("PROJECT_NOT_FOUND");
  });

  it("[K7] a project action without a project fails closed", () => {
    expect(outcome(decideForUser(ACTOR, "run.start", orgFacts("PM")))).toBe("PROJECT_NOT_FOUND");
  });

  it("[ADR-020 r2] org roles and project roles add up: an Admin who is PM edits environments", () => {
    const adminPm = facts("A", { projectRole: "pm" });
    expect(outcome(decideForUser(ACTOR, "environment.edit", adminPm))).toBe("ok");
    expect(outcome(decideForUser(ACTOR, "policy.requireHumanApproval.edit", adminPm))).toBe("ok");
  });

  it("[ADR-020 r2.4] org roles never satisfy run.approve, finding.acknowledge, run.start, deployment.request", () => {
    for (const action of [
      "run.approve",
      "finding.acknowledge",
      "run.start",
      "deployment.request",
    ] as const) {
      for (const role of ["O", "A"] as const) {
        expect(outcome(decideForUser(ACTOR, action, facts(role)))).toBe(RI);
      }
    }
  });

  it("[K9] the run initiator needs the self-approval option; allowed results say isSelfApproval", () => {
    const self = { runInitiatorUserId: ACTOR };
    expect(decideForUser(ACTOR, "run.approve", facts("PM"), self)).toEqual({
      allowed: false,
      reason: "SELF_APPROVAL_DISABLED",
    });
    expect(decideForUser(ACTOR, "run.approve", facts("LDev"), self)).toEqual({
      allowed: false,
      reason: "SELF_APPROVAL_DISABLED",
    });
    const on = { project: { archived: false, allowSelfApproval: true } };
    expect(decideForUser(ACTOR, "run.approve", facts("PM", on), self)).toEqual({
      allowed: true,
      isSelfApproval: true,
    });
    expect(decideForUser(ACTOR, "run.approve", facts("PM"), { runInitiatorUserId: OTHER })).toEqual(
      { allowed: true, isSelfApproval: false },
    );
    // ADR-020 rule 3.4: an unmatched push run has no initiator → never a self-approval.
    expect(decideForUser(ACTOR, "run.approve", facts("PM"), { runInitiatorUserId: null })).toEqual({
      allowed: true,
      isSelfApproval: false,
    });
  });

  it("[K8 before K9] a Developer not on the list gets NOT_ON_APPROVER_LIST even as initiator", () => {
    expect(
      outcome(decideForUser(ACTOR, "run.approve", facts("Dev"), { runInitiatorUserId: ACTOR })),
    ).toBe("NOT_ON_APPROVER_LIST");
  });

  it("[K11] Admin (or anyone) changing or removing the Owner → OWNER_PROTECTED", () => {
    for (const action of ["org.manage", "org.member.remove"] as const) {
      expect(outcome(decideForUser(ACTOR, action, orgFacts("A"), { targetUserId: OWNER }))).toBe(
        "OWNER_PROTECTED",
      );
      expect(outcome(decideForUser(ACTOR, action, orgFacts("A"), { targetUserId: OTHER }))).toBe(
        "ok",
      );
    }
  });

  it("[K10] removing or demoting the sole PM, or the sole PM leaving → SOLE_PM", () => {
    expect(
      outcome(
        decideForUser(ACTOR, "org.member.remove", orgFacts("A", { targetIsSolePmInOrg: true }), {
          targetUserId: OTHER,
        }),
      ),
    ).toBe("SOLE_PM");
    expect(
      outcome(decideForUser(ACTOR, "org.leave", orgFacts("PM", { actorIsSolePmInOrg: true }))),
    ).toBe("SOLE_PM");
    expect(
      outcome(
        decideForUser(
          ACTOR,
          "project.member.manage",
          facts("PM", { targetIsSolePmInProject: true }),
          { targetUserId: OTHER },
        ),
      ),
    ).toBe("SOLE_PM");
    // Without a target (an invite), the sole-PM fact is not consulted.
    expect(
      outcome(
        decideForUser(
          ACTOR,
          "project.member.manage",
          facts("PM", { targetIsSolePmInProject: true }),
        ),
      ),
    ).toBe("ok");
  });

  it("[AC-T-M5-007-03] an action outside the catalogue is denied", () => {
    expect(decideForUser(ACTOR, "project.everything", facts("PM"))).toEqual({
      allowed: false,
      reason: "ROLE_INSUFFICIENT",
    });
    expect(decideForUser(ACTOR, "toString", facts("O"))).toEqual({
      allowed: false,
      reason: "ROLE_INSUFFICIENT",
    });
    expect(
      decideForSystem("m1.run-executor", "system.everything", {
        projectRequested: false,
        orgAlive: true,
      }),
    ).toEqual({
      allowed: false,
      reason: "SYSTEM_ACTION_NOT_ALLOWED",
    });
  });
});

// Catalogue §5: allowed components per system action, written out independently of the matrix.
const SYSTEM_ROWS: ReadonlyArray<[m5.SystemAction, SystemComponent[], "refuse" | "allow"]> = [
  ["system.github.syncStatus", ["m1.github-webhook"], "allow"],
  ["system.run.execute", ["m1.run-executor"], "refuse"],
  ["system.run.cancelForArchive", ["m5.archive", "m1.run-executor"], "allow"],
  ["system.containers.sweep", ["m1.orphan-sweeper"], "allow"],
  ["system.wallet.generate", ["m1.wallet-generator"], "refuse"],
  ["system.deployment.submit", ["m2.deployment-submitter"], "refuse"],
  ["system.deployment.confirm", ["m2.deployment-confirmer"], "allow"],
  ["system.deployment.reconcile", ["m2.reconciler"], "allow"],
  ["system.registry.sync", ["m2.registry-sync"], "allow"],
  ["system.watcher.lifecycle", ["m3.watcher-recovery", "m3.watcher", "m5.archive"], "allow"],
  ["system.watcher.run", ["m3.watcher"], "refuse"],
  ["system.alert.evaluate", ["m3.alert-evaluator"], "refuse"],
  ["system.run.autoApprove", ["m4.auto-approval"], "refuse"],
  ["system.policy.reevaluate", ["m4.reevaluation"], "refuse"],
  ["system.project.archiveEffects", ["m5.archive"], "allow"],
  ["system.org.deleteEffects", ["m5.org-delete"], "allow"],
  ["system.member.removalEffects", ["m5.member-removal"], "allow"],
  ["system.notification.deliver", ["m5.notification-delivery"], "allow"],
  ["system.email.send", ["m5.email"], "allow"],
  ["system.maintenance.cleanup", ["platform.maintenance"], "allow"],
];

const activeProject: SystemFacts = {
  projectRequested: true,
  project: { archived: false, allowSelfApproval: false },
  orgAlive: true,
};

describe("permission policy — system actions (catalogue §5, K17)", () => {
  it("[AC-T-M5-007-01] covers all 20 system actions", () => {
    expect(SYSTEM_ROWS.map(([a]) => a).sort()).toEqual(Object.keys(SYSTEM_ACTION_RULES).sort());
  });

  for (const [action, allowed, whileArchived] of SYSTEM_ROWS) {
    it(`[AC-T-M5-007-01] ${action}: only ${allowed.join(", ")}; archived → ${whileArchived}`, () => {
      for (const component of SYSTEM_COMPONENT_VALUES) {
        const want = allowed.includes(component) ? "ok" : "SYSTEM_ACTION_NOT_ALLOWED";
        expect(outcome(decideForSystem(component, action, activeProject))).toBe(want);
      }
      const component = allowed[0] as SystemComponent;
      const archived = { ...activeProject, project: { archived: true, allowSelfApproval: false } };
      expect(outcome(decideForSystem(component, action, archived))).toBe(
        whileArchived === "refuse" ? "PROJECT_ARCHIVED" : "ok",
      );
    });
  }

  it("[K17] a user action asked by a system actor, or a system action by a user → refused", () => {
    expect(outcome(decideForSystem("m1.run-executor", "run.start", activeProject))).toBe(
      "SYSTEM_ACTION_NOT_ALLOWED",
    );
    expect(outcome(decideForUser(ACTOR, "system.run.execute", facts("PM")))).toBe(
      "SYSTEM_ACTION_NOT_ALLOWED",
    );
  });

  it("[catalogue §5] refuseArchived: deleted project → PROJECT_NOT_FOUND; orgAlive: deleted org", () => {
    const deleted = without(activeProject, "project");
    expect(outcome(decideForSystem("m1.run-executor", "system.run.execute", deleted))).toBe(
      "PROJECT_NOT_FOUND",
    );
    expect(
      outcome(
        decideForSystem("m1.github-webhook", "system.github.syncStatus", {
          projectRequested: false,
          orgAlive: false,
        }),
      ),
    ).toBe("PROJECT_NOT_FOUND");
    expect(
      outcome(
        decideForSystem("m1.run-executor", "system.run.execute", {
          ...activeProject,
          scopeMismatch: "org",
        }),
      ),
    ).toBe("NOT_ORG_MEMBER");
  });
});
