// C-030 contract suite: M5 membership commands (ADR-027 rule 4, TST-11). The removal and role
// cases run against the stand-in and the real commands on PostgreSQL (#150); the run-approver
// list is still stand-in only (#151). M3's hook is its stand-in here (TST-10).
import type { CallContext, m5, OrganizationId, UserId } from "@chainops/contracts";
import { and, asc, eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
import {
  openRollbackTx,
  realPermissions,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { MonitoringMemberHooksStandIn } from "../../../../test/support/stand-ins/m3/index.js";
import {
  MembershipCommandsStandIn,
  ProjectLifecycleStandIn,
  userCtx,
} from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { MembershipService } from "../application/membership.service.js";
import { SelfApprovalService } from "../application/self-approval.service.js";
import { MembersRepository } from "../infra/members.repository.js";
import { MembershipRepository } from "../infra/membership.repository.js";
import { ProjectsRepository } from "../infra/projects.repository.js";
import { auditEvents } from "../infra/tables/audit-events.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { projectMembers } from "../infra/tables/project-members.table.js";
import { projectRunApprovers } from "../infra/tables/project-run-approvers.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { MembershipCommandsFacade } from "./membership-commands.facade.js";

type MembershipCommands = m5.MembershipCommands;

const ctx = userCtx(fx.user.pm.id);
const projectId = fx.project.chainVault.id;
const organizationId = fx.org.chainOpsTeam.id;
const { pm, developer, approverDeveloper, owner, admin, member } = fx.user;

const membershipContract = defineContractSuite<MembershipCommands>(
  "MembershipCommands",
  (commands) => {
    it("[C-030] removes a project member", async () => {
      expect(
        await commands().removeProjectMember(ctx, { projectId, userId: developer.id }),
      ).toEqual({ ok: true, value: undefined });
    });

    it("[C-030] removing a non-member is a no-op success", async () => {
      expect(await commands().removeProjectMember(ctx, { projectId, userId: owner.id })).toEqual({
        ok: true,
        value: undefined,
      });
    });

    it("[C-030] refuses to remove the sole PM (M5_SOLE_PM)", async () => {
      const result = await commands().removeProjectMember(ctx, { projectId, userId: pm.id });
      expect(result).toMatchObject({ ok: false, error: { code: "M5_SOLE_PM" } });
    });

    it("[C-030] refuses to demote the sole PM (M5_SOLE_PM)", async () => {
      const result = await commands().changeProjectRole(ctx, {
        projectId,
        userId: pm.id,
        role: "developer",
      });
      expect(result).toMatchObject({ ok: false, error: { code: "M5_SOLE_PM" } });
    });
  },
);

const approverContract = defineContractSuite<MembershipCommands>(
  "MembershipCommands run approvers",
  (commands) => {
    it("[C-030] run approvers must be current Developers (M5_APPROVER_NOT_DEVELOPER)", async () => {
      const result = await commands().setRunApprovers(ctx, {
        projectId,
        userIds: [approverDeveloper.id, pm.id],
      });
      expect(result).toMatchObject({ ok: false, error: { code: "M5_APPROVER_NOT_DEVELOPER" } });
    });

    it("[C-030] accepts a list of current Developers", async () => {
      expect(
        await commands().setRunApprovers(ctx, {
          projectId,
          userIds: [developer.id, approverDeveloper.id],
        }),
      ).toEqual({ ok: true, value: undefined });
    });
  },
);

membershipContract("stand-in", () => new MembershipCommandsStandIn());
approverContract("stand-in", () => new MembershipCommandsStandIn());

const monitoring = () => new MonitoringMemberHooksStandIn();

/**
 * The real facade writing through `tx`; its own transactions become savepoints. `beforeWrite`
 * runs after the first permission check and before the command's transaction, like a change
 * that another request commits in between.
 */
function realCommands(tx: Tx, hooks = monitoring(), beforeWrite?: () => Promise<unknown>) {
  const database = {
    db: tx,
    withTransaction: async <T>(operation: (inner: Tx) => Promise<T>) => {
      await beforeWrite?.();
      return tx.transaction((inner) => operation(inner as Tx));
    },
  } as unknown as DatabaseService;
  const permissions = realPermissions(tx);
  const audit = realAudit(tx);
  const service = new MembershipService(
    database,
    new MembershipRepository(),
    new MembersRepository(),
    permissions,
    audit,
    hooks,
  );
  const selfApproval = new SelfApprovalService(
    database,
    new ProjectsRepository(),
    permissions,
    audit,
  );
  return new MembershipCommandsFacade(service, selfApproval);
}

let open: RollbackFixture | undefined;
afterEach(async () => {
  await open?.rollback();
  open = undefined;
});

membershipContract("real", async () => {
  open = await openRollbackTx();
  await seedTenancy(open.tx);
  return realCommands(open.tx);
});

describe("MembershipCommands on PostgreSQL", () => {
  const seeded = <T>(body: (tx: Tx) => Promise<T>) =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      return body(tx);
    });
  const projectRoles = async (tx: Tx) =>
    Object.fromEntries(
      (await tx.select().from(projectMembers).where(eq(projectMembers.projectId, projectId))).map(
        (row) => [row.userId, row.role],
      ),
    );
  const approvers = async (tx: Tx) =>
    (await tx.select().from(projectRunApprovers)).map((row) => row.userId);
  const orgRoleOf = async (tx: Tx, userId: UserId) => {
    const rows = await tx.select().from(organizationMembers);
    return rows.find((row) => row.userId === userId)?.role;
  };
  const audits = async (tx: Tx) =>
    (await tx.select().from(auditEvents).orderBy(asc(auditEvents.id))).map((row) => ({
      action: row.action,
      details: row.details,
    }));
  const orgCtx = (userId: UserId): CallContext => ({
    actor: { kind: "user", userId },
    organizationId,
    correlationId: ctx.correlationId,
  });

  it("[AC-M5.5.F03-01] removing an org member ends their projects, approvals and alerts", async () =>
    seeded(async (tx) => {
      const hooks = monitoring();
      const removeRecipient = vi.spyOn(hooks, "removeRecipientInTx");
      const result = await realCommands(tx, hooks).removeOrgMember(orgCtx(admin.id), {
        organizationId,
        userId: approverDeveloper.id,
      });
      expect(result).toEqual({ ok: true, value: undefined });
      expect(await orgRoleOf(tx, approverDeveloper.id)).toBeUndefined();
      expect(await projectRoles(tx)).not.toHaveProperty(approverDeveloper.id);
      expect(await approvers(tx)).toEqual([]);
      expect(removeRecipient).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ projectId }),
        { projectId, userId: approverDeveloper.id },
      );
      expect(await audits(tx)).toEqual([
        {
          action: "m5.project.approver_list_changed",
          details: {
            addedUserIds: [],
            removedUserIds: [approverDeveloper.id],
            cause: "member_removed",
          },
        },
        {
          action: "m5.member.removed",
          details: {
            targetUserId: approverDeveloper.id,
            scope: "organization",
            projectIds: [projectId],
          },
        },
      ]);
    }));

  it("[AC-M5.5.F03-02] removing twice succeeds and records one event", async () =>
    seeded(async (tx) => {
      const commands = realCommands(tx);
      const input = { organizationId, userId: member.id };
      expect(await commands.removeOrgMember(orgCtx(owner.id), input)).toMatchObject({ ok: true });
      expect(await commands.removeOrgMember(orgCtx(owner.id), input)).toMatchObject({ ok: true });
      expect((await audits(tx)).map((row) => row.action)).toEqual(["m5.member.removed"]);
    }));

  it("[AC-M5.5.F03-03] a Member can't remove, and nobody can remove the Owner", async () =>
    seeded(async (tx) => {
      const commands = realCommands(tx);
      await expect(
        commands.removeOrgMember(orgCtx(member.id), { organizationId, userId: developer.id }),
      ).rejects.toMatchObject({ code: "M5_FORBIDDEN" });
      await expect(
        commands.removeOrgMember(orgCtx(admin.id), { organizationId, userId: owner.id }),
      ).rejects.toMatchObject({ code: "M5_FORBIDDEN", reason: "OWNER_PROTECTED" });
      expect(await audits(tx)).toEqual([]);
    }));

  it("[AC-M5.5.F03-04] the Owner can't leave (BR-024)", async () =>
    seeded(async (tx) => {
      await expect(
        realCommands(tx).leaveOrganization(orgCtx(owner.id), { organizationId }),
      ).rejects.toMatchObject({ code: "M5_FORBIDDEN", reason: "OWNER_MUST_TRANSFER" });
      expect(await orgRoleOf(tx, owner.id)).toBe("owner");
    }));

  it("[AC-M5.5.F03-05] the sole PM can't be removed from the organization or leave", async () =>
    seeded(async (tx) => {
      const commands = realCommands(tx);
      const removed = await commands.removeOrgMember(orgCtx(admin.id), {
        organizationId,
        userId: pm.id,
      });
      expect(removed).toMatchObject({
        ok: false,
        error: {
          code: "M5_SOLE_PM",
          message: "Project PM is the only PM of ChainVault. Assign another PM first.",
        },
      });
      const left = await commands.leaveOrganization(orgCtx(pm.id), { organizationId });
      expect(left).toMatchObject({
        ok: false,
        error: {
          code: "M5_SOLE_PM",
          message: "You are the only PM of ChainVault. Assign another PM first.",
        },
      });
      expect(await orgRoleOf(tx, pm.id)).toBe("member");
      expect(await projectRoles(tx)).toHaveProperty(pm.id, "pm");
      expect(await audits(tx)).toEqual([]);
    }));

  it("[AC-M5.5.F03-06] leaving records m5.member.left", async () =>
    seeded(async (tx) => {
      const result = await realCommands(tx).leaveOrganization(orgCtx(developer.id), {
        organizationId,
      });
      expect(result).toMatchObject({ ok: true });
      expect(await orgRoleOf(tx, developer.id)).toBeUndefined();
      expect(await audits(tx)).toEqual([
        { action: "m5.member.left", details: { userId: developer.id, projectIds: [projectId] } },
      ]);
    }));

  it("[AC-M5.5.F03-07] another organization's ID is not found", async () =>
    seeded(async (tx) => {
      const other = "019ae000-0000-7000-8000-000000000299" as OrganizationId;
      const result = await realCommands(tx).removeOrgMember(orgCtx(owner.id), {
        organizationId: other,
        userId: member.id,
      });
      expect(result).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
      expect(await orgRoleOf(tx, member.id)).toBe("member");
    }));

  it("[AC-M5.5.F03-08] a failing M3 hook rolls the whole removal back", async () =>
    seeded(async (tx) => {
      const hooks = monitoring();
      vi.spyOn(hooks, "removeRecipientInTx").mockRejectedValue(new Error("monitor down"));
      await expect(
        realCommands(tx, hooks).removeOrgMember(orgCtx(owner.id), {
          organizationId,
          userId: approverDeveloper.id,
        }),
      ).rejects.toThrow("monitor down");
      expect(await orgRoleOf(tx, approverDeveloper.id)).toBe("member");
      expect(await approvers(tx)).toEqual([approverDeveloper.id]);
    }));

  it("[AC-M5.5.F03-09] an archived project refuses project changes but not an org removal", async () =>
    seeded(async (tx) => {
      await tx
        .update(projects)
        .set({ archivedAt: new Date(), archivedByUserId: pm.id })
        .where(eq(projects.id, projectId));
      const commands = realCommands(tx);
      await expect(
        commands.removeProjectMember(ctx, { projectId, userId: developer.id }),
      ).rejects.toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
      await expect(
        commands.changeProjectRole(ctx, { projectId, userId: developer.id, role: "pm" }),
      ).rejects.toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
      expect(
        await commands.removeOrgMember(orgCtx(owner.id), {
          organizationId,
          userId: developer.id,
        }),
      ).toMatchObject({ ok: true });
    }));

  it("[AC-M5.5.F03-10] a Developer can't change project members", async () =>
    seeded(async (tx) => {
      await expect(
        realCommands(tx).changeProjectRole(userCtx(developer.id), {
          projectId,
          userId: developer.id,
          role: "pm",
        }),
      ).rejects.toMatchObject({ code: "M5_FORBIDDEN" });
    }));

  it("[AC-M5.5.F03-11] Developer → PM drops the approver entry; PM → Developer does not add one", async () =>
    seeded(async (tx) => {
      const commands = realCommands(tx);
      expect(
        await commands.changeProjectRole(ctx, {
          projectId,
          userId: approverDeveloper.id,
          role: "pm",
        }),
      ).toMatchObject({ ok: true });
      expect(await approvers(tx)).toEqual([]);
      // With a second PM, the first may step down.
      expect(
        await commands.changeProjectRole(ctx, { projectId, userId: pm.id, role: "developer" }),
      ).toMatchObject({ ok: true });
      expect(await approvers(tx)).toEqual([]);
      expect(await projectRoles(tx)).toMatchObject({
        [approverDeveloper.id]: "pm",
        [pm.id]: "developer",
      });
      expect((await audits(tx)).map((row) => row.action)).toEqual([
        "m5.project.approver_list_changed",
        "m5.member.role_changed",
        "m5.member.role_changed",
      ]);
    }));

  const setOrgRole = (tx: Tx, userId: UserId, role: string) =>
    tx.update(organizationMembers).set({ role }).where(eq(organizationMembers.userId, userId));

  it("[AC-M5.5.F03-21] an actor demoted after the first check changes nothing", async () =>
    seeded(async (tx) => {
      const commands = realCommands(tx, monitoring(), () => setOrgRole(tx, admin.id, "member"));
      await expect(
        commands.removeOrgMember(orgCtx(admin.id), { organizationId, userId: developer.id }),
      ).rejects.toMatchObject({ code: "M5_FORBIDDEN" });
      expect(await orgRoleOf(tx, developer.id)).toBe("member");
      expect(await projectRoles(tx)).toHaveProperty(developer.id);
      expect(await audits(tx)).toEqual([]);
    }));

  it("[AC-M5.5.F03-22] a PM demoted after the first check can't change project members", async () =>
    seeded(async (tx) => {
      const demotePm = () =>
        tx
          .update(projectMembers)
          .set({ role: "developer" })
          .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, pm.id)));
      const commands = realCommands(tx, monitoring(), demotePm);
      await expect(
        commands.removeProjectMember(ctx, { projectId, userId: developer.id }),
      ).rejects.toMatchObject({ code: "M5_FORBIDDEN" });
      expect(await projectRoles(tx)).toHaveProperty(developer.id);
      expect(await audits(tx)).toEqual([]);
    }));

  it("[AC-M5.5.F03-23] removing with another organization's user ID has no effect", async () =>
    seeded(async (tx) => {
      const stranger = "019ae000-0000-7000-8000-000000000199" as UserId;
      expect(
        await realCommands(tx).removeOrgMember(orgCtx(owner.id), {
          organizationId,
          userId: stranger,
        }),
      ).toEqual({ ok: true, value: undefined });
      expect(await audits(tx)).toEqual([]);
    }));
});

// Stand-in only: shared state seen by the directory, and the archived-project refusal.
it("[C-030] stand-in removal drops the user from the directory and the approver list", async () => {
  const commands = new MembershipCommandsStandIn();
  await commands.removeProjectMember(ctx, { projectId, userId: approverDeveloper.id });
  expect(
    await commands.directory.filterCurrentProjectMembers(ctx, projectId, [approverDeveloper.id]),
  ).toEqual([]);
  expect(commands.runApproversOf(projectId)).toEqual([]);
});

it("[C-030] stand-in refuses changes on an archived project (M5_PROJECT_ARCHIVED)", async () => {
  const lifecycle = new ProjectLifecycleStandIn().setLifecycle(projectId, "archived");
  const commands = new MembershipCommandsStandIn({ lifecycle });
  expect(await commands.setSelfApproval(ctx, { projectId, allow: true })).toMatchObject({
    ok: false,
    error: { code: "M5_PROJECT_ARCHIVED" },
  });
  expect(commands.selfApprovalOf(projectId)).toBeUndefined();
});
