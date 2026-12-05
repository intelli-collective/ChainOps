// Integration tests for the real permission service (ADR-020; Permission-Catalogue; #131).
// Real PostgreSQL (TST-04); each test seeds the shared fixtures in a rolled-back transaction.
import type {
  CallContext,
  CorrelationId,
  m5,
  OrganizationId,
  ProjectId,
  UserId,
} from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  type EmailVerificationSetting,
  realPermissions,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import {
  ForbiddenError,
  NonRetryableJobError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";
import { PermissionFactsRepository } from "../infra/permission-facts.repository.js";
import { ProjectsRepository } from "../infra/projects.repository.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { projectMembers } from "../infra/tables/project-members.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { users } from "../infra/tables/users.table.js";
import { PermissionService } from "./permission.service.js";
import { ConfigService } from "@nestjs/config";

const org = fx.org.chainOpsTeam;
const project = fx.project.chainVault;
const correlationId = "019ae000-0000-7000-8000-000000000c31" as CorrelationId;
const otherOrgId = "019ae000-0000-7000-8000-000000000202" as OrganizationId;
const otherProjectId = "019ae000-0000-7000-8000-000000000302" as ProjectId;

const ctxFor = (userId: UserId): CallContext => ({
  actor: { kind: "user", userId },
  organizationId: org.id,
  projectId: project.id,
  correlationId,
});
const orgCtxFor = (userId: UserId): CallContext => ({
  actor: { kind: "user", userId },
  organizationId: org.id,
  correlationId,
});
const onProject: m5.Resource = {
  type: "project",
  id: project.id,
  organizationId: org.id,
  projectId: project.id,
};
const onOrg: m5.Resource = { type: "organization", id: org.id, organizationId: org.id };

/** Runs `body` with the fixtures seeded and the real service reading through the same tx. */
function withService(
  body: (perms: m5.PermissionService, tx: Tx) => Promise<void>,
  emailVerification: EmailVerificationSetting = "off",
): Promise<void> {
  return withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    await body(realPermissions(tx, emailVerification), tx);
  });
}

const outcome = (d: m5.PermissionDecision) => (d.allowed ? "ok" : d.reason);

describe("PermissionService (real database)", () => {
  it("[ADR-020 r1.5] reads roles live: a removed Developer is refused on the next call", () =>
    withService(async (perms, tx) => {
      const dev = ctxFor(fx.user.developer.id);
      expect(outcome(await perms.can(dev, "run.start", onProject))).toBe("ok");
      await tx
        .delete(projectMembers)
        .where(
          and(
            eq(projectMembers.projectId, project.id),
            eq(projectMembers.userId, fx.user.developer.id),
          ),
        );
      expect(outcome(await perms.can(dev, "run.start", onProject))).toBe("NOT_PROJECT_MEMBER");
    }));

  it("[K8] run.approve: listed Developer and PM yes, unlisted Developer NOT_ON_APPROVER_LIST", () =>
    withService(async (perms) => {
      expect(
        outcome(await perms.can(ctxFor(fx.user.approverDeveloper.id), "run.approve", onProject)),
      ).toBe("ok");
      expect(outcome(await perms.can(ctxFor(fx.user.pm.id), "run.approve", onProject))).toBe("ok");
      expect(outcome(await perms.can(ctxFor(fx.user.developer.id), "run.approve", onProject))).toBe(
        "NOT_ON_APPROVER_LIST",
      );
    }));

  it("[K9] self-approval follows projects.allow_self_approval", () =>
    withService(async (perms, tx) => {
      const pm = ctxFor(fx.user.pm.id);
      const self = { runInitiatorUserId: fx.user.pm.id };
      expect(await perms.can(pm, "run.approve", onProject, self)).toEqual({
        allowed: false,
        reason: "SELF_APPROVAL_DISABLED",
      });
      await tx.update(projects).set({ allowSelfApproval: true }).where(eq(projects.id, project.id));
      expect(await perms.assertCan(pm, "run.approve", onProject, self)).toEqual({
        isSelfApproval: true,
      });
    }));

  it("[K6] archived project: writes PROJECT_ARCHIVED (409 code), reads and restore allowed", () =>
    withService(async (perms, tx) => {
      await tx
        .update(projects)
        .set({ archivedAt: new Date(), archivedByUserId: fx.user.pm.id })
        .where(eq(projects.id, project.id));
      const pm = ctxFor(fx.user.pm.id);
      expect(outcome(await perms.can(pm, "run.start", onProject))).toBe("PROJECT_ARCHIVED");
      const refused = perms.assertCan(pm, "environment.edit", onProject);
      await expect(refused).rejects.toBeInstanceOf(ForbiddenError);
      await expect(refused).rejects.toHaveProperty("code", "M5_PROJECT_ARCHIVED");
      expect(outcome(await perms.can(pm, "project.view", onProject))).toBe("ok");
      expect(outcome(await perms.can(pm, "project.restore", onProject))).toBe("ok");
    }));

  it("[K7] deleted project → PROJECT_NOT_FOUND; deleted organization → not found", () =>
    withService(async (perms, tx) => {
      const pm = ctxFor(fx.user.pm.id);
      await tx
        .update(organizations)
        .set({ deletedAt: new Date(), deletedByUserId: fx.user.owner.id })
        .where(eq(organizations.id, org.id));
      expect(outcome(await perms.can(pm, "project.view", onProject))).toBe("PROJECT_NOT_FOUND");
      expect(outcome(await perms.can(orgCtxFor(fx.user.owner.id), "org.view", onOrg))).toBe(
        "NOT_ORG_MEMBER",
      );
    }));

  it("[ADR-020 r7.2] ID swap: another tenant's org or project is not found (404 codes)", () =>
    withService(async (perms, tx) => {
      await tx.insert(organizations).values({
        id: otherOrgId,
        name: "Other Team",
        slug: "other-team",
        teamSize: "2-10",
        createdByUserId: fx.user.admin.id,
      });
      await tx
        .insert(organizationMembers)
        .values({ organizationId: otherOrgId, userId: fx.user.admin.id, role: "owner" });
      await tx.insert(projects).values({
        id: otherProjectId,
        organizationId: otherOrgId,
        name: "Other",
        framework: "hardhat",
        createdByUserId: fx.user.admin.id,
      });
      const pm = ctxFor(fx.user.pm.id);
      // The resource claims the PM's organization but names the other tenant's project.
      const swapped: m5.Resource = {
        type: "project",
        id: otherProjectId,
        organizationId: org.id,
        projectId: otherProjectId,
      };
      expect(
        outcome(await perms.can({ ...pm, projectId: otherProjectId }, "project.view", swapped)),
      ).toBe("PROJECT_NOT_FOUND");
      // ctx says ChainOps Team, the resource says the other organization.
      const foreign: m5.Resource = { ...swapped, organizationId: otherOrgId };
      const refused = perms.assertCan(orgCtxFor(fx.user.admin.id), "project.view", foreign);
      await expect(refused).rejects.toHaveProperty("code", "PLATFORM_NOT_FOUND");
      // ctx project and resource project differ.
      expect(
        outcome(await perms.can(pm, "project.view", { ...onProject, projectId: otherProjectId })),
      ).toBe("PROJECT_NOT_FOUND");
    }));

  it("[K3/K4] outsider → NOT_ORG_MEMBER; Org Member without a project role → NOT_PROJECT_MEMBER", () =>
    withService(async (perms, tx) => {
      const stranger = "019ae000-0000-7000-8000-0000000001ff" as UserId;
      // K1: no user row at all.
      expect(outcome(await perms.can(ctxFor(stranger), "project.view", onProject))).toBe(
        "NOT_AUTHENTICATED",
      );
      // K3: a real user who is not in the organization.
      await tx.insert(users).values({
        id: stranger,
        fullName: "Outsider",
        email: "outsider@chainops.example",
        passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
        termsAcceptedAt: new Date(),
      });
      expect(outcome(await perms.can(ctxFor(stranger), "project.view", onProject))).toBe(
        "NOT_ORG_MEMBER",
      );
      expect(outcome(await perms.can(ctxFor(fx.user.member.id), "project.view", onProject))).toBe(
        "NOT_PROJECT_MEMBER",
      );
      expect(outcome(await perms.can(ctxFor(fx.user.owner.id), "project.view", onProject))).toBe(
        "ok",
      );
      expect(
        outcome(await perms.can(ctxFor(fx.user.owner.id), "environment.edit", onProject)),
      ).toBe("ROLE_INSUFFICIENT");
    }));

  it("[K10] the sole PM can't leave or be removed; a second PM lifts it", () =>
    withService(async (perms, tx) => {
      const pmLeaves = await perms.can(orgCtxFor(fx.user.pm.id), "org.leave", onOrg);
      expect(outcome(pmLeaves)).toBe("SOLE_PM");
      const target = { targetUserId: fx.user.pm.id };
      expect(
        outcome(await perms.can(orgCtxFor(fx.user.owner.id), "org.member.remove", onOrg, target)),
      ).toBe("SOLE_PM");
      expect(
        outcome(await perms.can(ctxFor(fx.user.pm.id), "project.member.manage", onProject, target)),
      ).toBe("SOLE_PM");
      await tx
        .update(projectMembers)
        .set({ role: "pm" })
        .where(
          and(
            eq(projectMembers.projectId, project.id),
            eq(projectMembers.userId, fx.user.developer.id),
          ),
        );
      expect(outcome(await perms.can(orgCtxFor(fx.user.pm.id), "org.leave", onOrg))).toBe("ok");
      expect(
        outcome(await perms.can(orgCtxFor(fx.user.owner.id), "org.member.remove", onOrg, target)),
      ).toBe("ok");
    }));

  it("[K11/K12] Admin can't remove the Owner; the Owner must transfer before leaving", () =>
    withService(async (perms) => {
      const removeOwner = await perms.can(orgCtxFor(fx.user.admin.id), "org.member.remove", onOrg, {
        targetUserId: fx.user.owner.id,
      });
      expect(outcome(removeOwner)).toBe("OWNER_PROTECTED");
      expect(outcome(await perms.can(orgCtxFor(fx.user.owner.id), "org.leave", onOrg))).toBe(
        "OWNER_MUST_TRANSFER",
      );
    }));

  it("[K2] with verification required, an unverified user is refused until verified", () =>
    withService(async (perms, tx) => {
      const dev = ctxFor(fx.user.developer.id);
      expect(outcome(await perms.can(dev, "run.start", onProject))).toBe("EMAIL_NOT_VERIFIED");
      await tx
        .update(users)
        .set({ emailVerifiedAt: new Date() })
        .where(eq(users.id, fx.user.developer.id));
      expect(outcome(await perms.can(dev, "run.start", onProject))).toBe("ok");
    }, "required"));

  it("[C-001] evaluateMany answers each action from one fact load", () =>
    withService(async (perms) => {
      const decisions = await perms.evaluateMany(
        ctxFor(fx.user.developer.id),
        ["project.view", "run.start", "run.approve", "project.archive"],
        onProject,
      );
      expect(Object.fromEntries([...decisions].map(([a, d]) => [a, outcome(d)]))).toEqual({
        "project.view": "ok",
        "run.start": "ok",
        "run.approve": "NOT_ON_APPROVER_LIST",
        "project.archive": "ROLE_INSUFFICIENT",
      });
    }));

  it("[K17] forJob: listed system component passes; archived project stops run execution", () =>
    withService(async (perms, tx) => {
      const envelope = {
        v: 1,
        correlationId,
        actor: { kind: "system", component: "m1.run-executor" },
        orgId: org.id,
        projectId: project.id,
      } as const;
      await expect(perms.forJob(envelope, "system.run.execute")).resolves.toMatchObject({
        organizationId: org.id,
        projectId: project.id,
      });
      await expect(perms.forJob(envelope, "system.wallet.generate")).rejects.toBeInstanceOf(
        NonRetryableJobError,
      );
      await tx
        .update(projects)
        .set({ archivedAt: new Date(), archivedByUserId: fx.user.pm.id })
        .where(eq(projects.id, project.id));
      await expect(perms.forJob(envelope, "system.run.execute")).rejects.toHaveProperty(
        "message",
        "PROJECT_ARCHIVED",
      );
    }));

  it("[AC-T-M5-007-03] an unknown action is denied, also for the Owner", () =>
    withService(async (perms) => {
      const unknown = "project.everything" as m5.PermissionAction;
      expect(await perms.can(ctxFor(fx.user.owner.id), unknown, onProject)).toEqual({
        allowed: false,
        reason: "ROLE_INSUFFICIENT",
      });
    }));
});

describe("PermissionService failure to decide", () => {
  it("[ADR-020 r1.2] a database failure throws UnavailableError, never an allow", async () => {
    const broken = {
      db: { transaction: () => Promise.reject(new Error("connection refused")) },
    } as unknown as DatabaseService;
    const service = new PermissionService(
      broken,
      new OrganizationsRepository(),
      new ProjectsRepository(),
      new PermissionFactsRepository(),
      new ConfigService({ CHAINOPS_EMAIL_VERIFICATION: "off" }),
    );
    await expect(service.can(ctxFor(fx.user.pm.id), "run.start", onProject)).rejects.toBeInstanceOf(
      UnavailableError,
    );
  });
});
