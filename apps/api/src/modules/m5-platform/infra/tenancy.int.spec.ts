// Integration tests for the tenancy tables and their repositories (Shared-Tables T-04, T-05,
// T-07, T-08, T-09; ADR-020 rule 7; #115). Each test runs in a rolled-back transaction.
import type { OrganizationId, ProjectId, ProjectScope, UserId } from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import type { Tx } from "../../../platform/db/database.service.js";
import { OrganizationsRepository } from "./organizations.repository.js";
import { ProjectsRepository } from "./projects.repository.js";
import { organizationMembers } from "./tables/organization-members.table.js";
import { organizations } from "./tables/organizations.table.js";
import { projectMembers } from "./tables/project-members.table.js";
import { projectRunApprovers } from "./tables/project-run-approvers.table.js";
import { projects } from "./tables/projects.table.js";
import { users } from "./tables/users.table.js";

const org = fx.org.chainOpsTeam;
const project = fx.project.chainVault;
const scope: ProjectScope = { organizationId: org.id, projectId: project.id };
const archivedAt = new Date("2026-12-05T11:00:00.000Z");

// A second tenant for ID-swap tests (ADR-020 rule 7.2). Test-only IDs in the fixture layout;
// ASSUMPTION: the shared fixtures have one organization, so the second one lives here.
const otherOrgId = "019ae000-0000-7000-8000-000000000202" as OrganizationId;
const otherProjectId = "019ae000-0000-7000-8000-000000000302" as ProjectId;

/** The PostgreSQL error code and constraint name behind a failed Drizzle query. */
async function pgFailure(
  action: Promise<unknown>,
): Promise<{ code?: string; constraint?: string }> {
  try {
    await action;
  } catch (error) {
    let cause: unknown = error;
    while (cause instanceof Error && !("code" in cause) && cause.cause !== undefined) {
      cause = cause.cause;
    }
    const { code, constraint } = cause as { code?: string; constraint?: string };
    return { code, constraint };
  }
  throw new Error("expected the query to fail");
}

/** Seeds the fixture users, ChainOps Team with its members and ChainVault with its members. */
async function seedTenancy(tx: Tx): Promise<void> {
  await tx.insert(users).values(
    Object.values(fx.user).map((u) => ({
      id: u.id,
      fullName: u.displayName,
      email: u.email,
      // Placeholder string, not a real password hash (TST-07).
      passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
      termsAcceptedAt: new Date("2026-12-05T10:00:00.000Z"),
    })),
  );
  await tx.insert(organizations).values({
    id: org.id,
    name: org.name,
    slug: "chainops-team",
    teamSize: "2-10",
    createdByUserId: fx.user.owner.id,
  });
  await tx
    .insert(organizationMembers)
    .values(org.members.map((m) => ({ organizationId: org.id, userId: m.userId, role: m.role })));
  await tx.insert(projects).values({
    id: project.id,
    organizationId: org.id,
    name: project.name,
    framework: "hardhat",
    createdByUserId: fx.user.pm.id,
  });
  await tx
    .insert(projectMembers)
    .values(
      project.members.map((m) => ({ projectId: project.id, userId: m.userId, role: m.role })),
    );
  await tx.insert(projectRunApprovers).values(
    project.runApproverUserIds.map((userId) => ({
      projectId: project.id,
      userId,
      addedByUserId: fx.user.pm.id,
    })),
  );
}

/** A second organization owned by the fixture Admin, with one project. */
async function seedOtherTenant(tx: Tx): Promise<void> {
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
    name: project.name,
    framework: "hardhat",
    createdByUserId: fx.user.admin.id,
  });
}

const setOrgRole = (tx: Tx, userId: UserId, role: string) =>
  tx
    .update(organizationMembers)
    .set({ role, updatedAt: new Date() })
    .where(
      and(eq(organizationMembers.organizationId, org.id), eq(organizationMembers.userId, userId)),
    );

describe("platform.organization_members — one Owner per organization (BR-024)", () => {
  it("[BR-024] rejects a second Owner in the same organization", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      return pgFailure(setOrgRole(tx, fx.user.admin.id, "owner"));
    });
    expect(failure).toEqual({
      code: "23505",
      constraint: "organization_members_organization_id_key",
    });
  });

  it("[BR-024] allows one Owner in each of two organizations", async () => {
    const owners = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await seedOtherTenant(tx);
      return tx
        .select({ organizationId: organizationMembers.organizationId })
        .from(organizationMembers)
        .where(eq(organizationMembers.role, "owner"));
    });
    expect(owners).toHaveLength(2);
  });

  it("[BR-024] transfers ownership in one transaction: demote the old Owner, then promote", async () => {
    const owner = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await setOrgRole(tx, fx.user.owner.id, "admin");
      await setOrgRole(tx, fx.user.admin.id, "owner");
      return new OrganizationsRepository().findOwnerInTx(tx, { organizationId: org.id });
    });
    expect(owner).toEqual({ userId: fx.user.admin.id, role: "owner" });
  });

  it("[T-05] rejects a role that is not an OrgRole code", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      return pgFailure(setOrgRole(tx, fx.user.member.id, "pm"));
    });
    expect(failure).toEqual({ code: "23514", constraint: "organization_members_role_check" });
  });
});

describe("platform tenancy tables — keys and checks", () => {
  it("[T-04] frees an organization slug when the organization is deleted", async () => {
    const result = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const second = {
        name: "Copy",
        slug: "chainops-team",
        teamSize: "1",
        createdByUserId: fx.user.admin.id,
      };
      // A savepoint, so the outer transaction survives the expected failure.
      const duplicate = await pgFailure(
        tx.transaction(async (sp) => {
          await sp.insert(organizations).values(second);
        }),
      );
      await tx
        .update(organizations)
        .set({ deletedAt: archivedAt })
        .where(eq(organizations.id, org.id));
      await tx.insert(organizations).values(second);
      return duplicate;
    });
    expect(result).toEqual({ code: "23505", constraint: "organizations_slug_key" });
  });

  it("[T-07] frees a project name in the organization when the project is deleted", async () => {
    const result = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const second = {
        organizationId: org.id,
        name: project.name,
        framework: "hardhat",
        createdByUserId: fx.user.pm.id,
      };
      const duplicate = await pgFailure(
        tx.transaction(async (sp) => {
          await sp.insert(projects).values(second);
        }),
      );
      await tx
        .update(projects)
        .set({ archivedAt, deletedAt: archivedAt })
        .where(eq(projects.id, project.id));
      await tx.insert(projects).values(second);
      return duplicate;
    });
    expect(result).toEqual({ code: "23505", constraint: "projects_organization_id_name_key" });
  });

  it.each([
    [
      "a framework that is not a Framework code",
      { framework: "foundry" },
      "projects_framework_check",
    ],
    [
      "a delete of a project that is not archived",
      { deletedAt: archivedAt },
      "projects_deleted_at_check",
    ],
    [
      "an archiver without an archive time",
      { archivedByUserId: fx.user.pm.id },
      "projects_archived_by_user_id_check",
    ],
  ])("[T-07] rejects %s", async (_label, change, constraint) => {
    const failure = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      return pgFailure(tx.update(projects).set(change).where(eq(projects.id, project.id)));
    });
    expect(failure).toEqual({ code: "23514", constraint });
  });

  it("[T-08] rejects a role that is not a ProjectRole code", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      return pgFailure(
        tx
          .insert(projectMembers)
          .values({ projectId: project.id, userId: fx.user.member.id, role: "owner" }),
      );
    });
    expect(failure).toEqual({ code: "23514", constraint: "project_members_role_check" });
  });

  it("[T-09] rejects a run approver who is not a member of the project", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      return pgFailure(
        tx.insert(projectRunApprovers).values({
          projectId: project.id,
          userId: fx.user.member.id,
          addedByUserId: fx.user.pm.id,
        }),
      );
    });
    expect(failure).toEqual({
      code: "23503",
      constraint: "project_run_approvers_project_id_user_id_fkey",
    });
  });

  // 23001 = restrict_violation: ON DELETE RESTRICT, not a plain foreign-key violation.
  it("[T-09] refuses to delete a member who is still a run approver (ADR-027 rule 4.2)", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      return pgFailure(
        tx
          .delete(projectMembers)
          .where(
            and(
              eq(projectMembers.projectId, project.id),
              eq(projectMembers.userId, fx.user.approverDeveloper.id),
            ),
          ),
      );
    });
    expect(failure).toEqual({
      code: "23001",
      constraint: "project_run_approvers_project_id_user_id_fkey",
    });
  });
});

describe("OrganizationsRepository (ADR-020 rule 7)", () => {
  const repo = new OrganizationsRepository();
  const orgScope = { organizationId: org.id };

  it("[ADR-020 r7] returns the organization and members only in their own scope", async () => {
    const result = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await seedOtherTenant(tx);
      return {
        org: await repo.findInTx(tx, orgScope),
        member: await repo.findMemberInTx(tx, orgScope, fx.user.member.id),
        memberElsewhere: await repo.findMemberInTx(
          tx,
          { organizationId: otherOrgId },
          fx.user.member.id,
        ),
        owner: await repo.findOwnerInTx(tx, orgScope),
      };
    });
    expect(result.org?.id).toBe(org.id);
    expect(result.member).toEqual({ userId: fx.user.member.id, role: "member" });
    expect(result.memberElsewhere).toBeUndefined();
    expect(result.owner).toEqual({ userId: fx.user.owner.id, role: "owner" });
  });

  it("[ADR-024 r4.3] treats a deleted organization and its memberships as not found", async () => {
    const result = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await tx
        .update(organizations)
        .set({ deletedAt: archivedAt, deletedByUserId: fx.user.owner.id })
        .where(eq(organizations.id, org.id));
      return [
        await repo.findInTx(tx, orgScope),
        await repo.findMemberInTx(tx, orgScope, fx.user.member.id),
        await repo.findOwnerInTx(tx, orgScope),
      ];
    });
    expect(result).toEqual([undefined, undefined, undefined]);
  });
});

describe("ProjectsRepository (ADR-020 rule 7)", () => {
  const repo = new ProjectsRepository();

  it("[ADR-020 r7] returns the project, a member and the run-approver list in scope", async () => {
    const result = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      return {
        project: await repo.findInTx(tx, scope),
        member: await repo.findMemberInTx(tx, scope, fx.user.developer.id),
        approvers: await repo.listRunApproverIdsInTx(tx, scope),
      };
    });
    expect(result.project).toMatchObject({
      id: project.id,
      allowSelfApproval: false,
      archivedAt: null,
    });
    expect(result.member).toEqual({ userId: fx.user.developer.id, role: "developer" });
    expect(result.approvers).toEqual(project.runApproverUserIds);
  });

  it("[ADR-020 r7.2] treats another organization's project ID as not found", async () => {
    const result = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await seedOtherTenant(tx);
      const swapped = { organizationId: org.id, projectId: otherProjectId };
      return [
        await repo.findInTx(tx, swapped),
        await repo.findMemberInTx(tx, swapped, fx.user.admin.id),
        await repo.listRunApproverIdsInTx(tx, {
          organizationId: otherOrgId,
          projectId: project.id,
        }),
      ];
    });
    expect(result).toEqual([undefined, undefined, []]);
  });

  it("[ADR-024 r4.3] treats every project of a deleted organization as not found", async () => {
    const result = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      // Org delete archives the projects first, then sets the org tombstone (ADR-024 r4.3).
      await tx
        .update(projects)
        .set({ archivedAt, archivedByUserId: fx.user.owner.id })
        .where(eq(projects.id, project.id));
      await tx
        .update(organizations)
        .set({ deletedAt: archivedAt, deletedByUserId: fx.user.owner.id })
        .where(eq(organizations.id, org.id));
      return [
        await repo.findInTx(tx, scope),
        await repo.findMemberInTx(tx, scope, fx.user.pm.id),
        await repo.listRunApproverIdsInTx(tx, scope),
      ];
    });
    expect(result).toEqual([undefined, undefined, []]);
  });

  it("[ADR-024] returns an archived project but hides a deleted one", async () => {
    const result = await withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await tx
        .update(projects)
        .set({ archivedAt, archivedByUserId: fx.user.pm.id })
        .where(eq(projects.id, project.id));
      const archived = await repo.findInTx(tx, scope);
      await tx.update(projects).set({ deletedAt: archivedAt }).where(eq(projects.id, project.id));
      return {
        archived,
        deleted: await repo.findInTx(tx, scope),
        member: await repo.findMemberInTx(tx, scope, fx.user.pm.id),
        approvers: await repo.listRunApproverIdsInTx(tx, scope),
      };
    });
    expect(result.archived?.archivedAt).toEqual(archivedAt);
    expect(result.deleted).toBeUndefined();
    expect(result.member).toBeUndefined();
    expect(result.approvers).toEqual([]);
  });
});
