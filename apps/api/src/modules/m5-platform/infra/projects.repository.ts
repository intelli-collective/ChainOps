// Project reads for M5 services (Shared-Tables T-07, T-08, T-09). Private to M5 (ADR-002 rule 5).
// Scoped reads take the `ProjectScope` from `ctx` and filter by both organization and project
// (ADR-020 rule 7, DB-27): a project ID from another organization is not found. Deleted projects,
// and every project of a deleted organization, are not found (T-07, ADR-024 r4.3, ADR-029 R-01);
// archived projects are returned, and the caller decides what archive blocks (ADR-024).
// `findForUserInTx` bootstraps project-only request scope through organization membership.
import { Injectable } from "@nestjs/common";
import type {
  Framework,
  OrganizationId,
  OrgRole,
  OrgScope,
  ProjectId,
  ProjectRole,
  ProjectScope,
  UserId,
} from "@chainops/contracts";
import { and, asc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { projectMembers } from "./tables/project-members.table.js";
import { organizationMembers } from "./tables/organization-members.table.js";
import { organizations } from "./tables/organizations.table.js";
import { projectRunApprovers } from "./tables/project-run-approvers.table.js";
import { projects } from "./tables/projects.table.js";

export type ProjectRow = typeof projects.$inferSelect;

export interface ProjectMemberRow {
  readonly userId: UserId;
  readonly role: ProjectRole;
}

/**
 * The project in scope exists in the scoped organization, and neither is deleted.
 * Every query using it must join `organizations` with `withOrganization`.
 */
const inScope = (scope: ProjectScope): SQL | undefined =>
  and(
    eq(projects.id, scope.projectId),
    eq(projects.organizationId, scope.organizationId),
    isNull(projects.deletedAt),
    isNull(organizations.deletedAt),
  );

/** A project in the project list, with the caller's own project role (null for Owner/Admin without one). */
export interface VisibleProjectRow {
  readonly id: ProjectId;
  readonly name: string;
  readonly description: string | null;
  readonly framework: string;
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
  readonly role: ProjectRole | null;
}

const withOrganization = eq(organizations.id, projects.organizationId);

/** A project the creation wizard inserts (C-031). */
export interface NewProject {
  readonly organizationId: OrganizationId;
  readonly name: string;
  readonly description: string | null;
  readonly framework: Framework;
  readonly creatorUserId: UserId;
}

@Injectable()
export class ProjectsRepository {
  /** Bootstrap project-only request scope, restricted to the session user's live organization. */
  async findForUserInTx(
    tx: Tx,
    projectId: ProjectId,
    userId: UserId,
  ): Promise<ProjectRow | undefined> {
    const [row] = await tx
      .select({ project: projects })
      .from(projects)
      .innerJoin(organizations, withOrganization)
      .innerJoin(organizationMembers, eq(organizationMembers.organizationId, organizations.id))
      .where(
        and(
          eq(projects.id, projectId),
          eq(organizationMembers.userId, userId),
          isNull(projects.deletedAt),
          isNull(organizations.deletedAt),
        ),
      );
    return row?.project;
  }

  /** The project in scope, or undefined when missing, in another org, or it or its org is deleted. */
  async findInTx(tx: Tx, scope: ProjectScope): Promise<ProjectRow | undefined> {
    const [row] = await tx
      .select({ project: projects })
      .from(projects)
      .innerJoin(organizations, withOrganization)
      .where(inScope(scope));
    return row?.project;
  }

  /**
   * Like `findInTx`, but first takes `SELECT … FOR SHARE` on the project row only (not the
   * organization row), so archive's `FOR UPDATE` waits for the caller's transaction (ADR-020 rule
   * 5.2). The lock is taken without a join: Postgres wants unqualified names in `FOR SHARE OF`.
   */
  async findForShareInTx(tx: Tx, scope: ProjectScope): Promise<ProjectRow | undefined> {
    const [locked] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(
        and(
          eq(projects.id, scope.projectId),
          eq(projects.organizationId, scope.organizationId),
          isNull(projects.deletedAt),
        ),
      )
      .for("share");
    // Read after the lock, so the row cannot change before the caller's transaction ends. This
    // also applies the organization-deleted rule (ADR-029 R-01).
    return locked ? this.findInTx(tx, scope) : undefined;
  }

  /**
   * The new project and its creator as its only PM (C-031, DEC-M5-002/007), or "name_taken" when
   * a live project of the organization already has this name (T-07 partial unique index; also two
   * creates racing for the same name). `ON CONFLICT DO NOTHING` keeps the transaction usable.
   */
  async insertWithCreatorPmInTx(tx: Tx, input: NewProject): Promise<ProjectId | "name_taken"> {
    const [project] = await tx
      .insert(projects)
      .values({
        organizationId: input.organizationId,
        name: input.name,
        description: input.description,
        framework: input.framework,
        createdByUserId: input.creatorUserId,
      })
      .onConflictDoNothing({
        target: [projects.organizationId, projects.name],
        where: isNull(projects.deletedAt),
      })
      .returning({ id: projects.id });
    if (!project) return "name_taken";
    // addedByUserId stays null: "the creator, added when the project was created" (T-08).
    await tx
      .insert(projectMembers)
      .values({ projectId: project.id, userId: input.creatorUserId, role: "pm" });
    return project.id as ProjectId;
  }

  /** The self-approval setting (T-07), or undefined when the project is missing or out of scope. */
  async findSelfApprovalInTx(tx: Tx, scope: ProjectScope): Promise<boolean | undefined> {
    return (await this.findInTx(tx, scope))?.allowSelfApproval;
  }

  /**
   * Sets the self-approval setting under `SELECT … FOR UPDATE` on the project row, so two
   * changes cannot both report the same `from` value in their audit events. Returns the value
   * before the change, "archived" (nothing changed) or undefined when the project is missing,
   * deleted or out of scope. The archive check reads the locked row: taking `FOR SHARE` first
   * and upgrading would deadlock two concurrent changes.
   */
  async setSelfApprovalInTx(
    tx: Tx,
    scope: ProjectScope,
    allow: boolean,
  ): Promise<boolean | "archived" | undefined> {
    const [locked] = await tx
      .select({ previous: projects.allowSelfApproval, archivedAt: projects.archivedAt })
      .from(projects)
      .where(
        and(
          eq(projects.id, scope.projectId),
          eq(projects.organizationId, scope.organizationId),
          isNull(projects.deletedAt),
        ),
      )
      .for("update");
    if (!locked) return undefined;
    if (locked.archivedAt !== null) return "archived";
    if (locked.previous !== allow) {
      await tx
        .update(projects)
        .set({ allowSelfApproval: allow, updatedAt: new Date() })
        .where(eq(projects.id, scope.projectId));
    }
    return locked.previous;
  }

  /** The user's membership in the project in scope; undefined when none or out of scope. */
  async findMemberInTx(
    tx: Tx,
    scope: ProjectScope,
    userId: UserId,
  ): Promise<ProjectMemberRow | undefined> {
    const [row] = await tx
      .select({ userId: projectMembers.userId, role: projectMembers.role })
      .from(projectMembers)
      .innerJoin(projects, eq(projects.id, projectMembers.projectId))
      .innerJoin(organizations, withOrganization)
      .where(and(inScope(scope), eq(projectMembers.userId, userId)));
    // The role CHECK constraint limits stored values to ProjectRole codes.
    return row && { userId: row.userId as UserId, role: row.role as ProjectRole };
  }

  /** Every current member of the project in scope with their role; empty when out of scope. */
  async listMembersInTx(tx: Tx, scope: ProjectScope): Promise<ProjectMemberRow[]> {
    const rows = await tx
      .select({ userId: projectMembers.userId, role: projectMembers.role })
      .from(projectMembers)
      .innerJoin(projects, eq(projects.id, projectMembers.projectId))
      .innerJoin(organizations, withOrganization)
      .where(inScope(scope))
      .orderBy(asc(projectMembers.createdAt), asc(projectMembers.userId));
    // The role CHECK constraint limits stored values to ProjectRole codes.
    return rows.map((row) => ({ userId: row.userId as UserId, role: row.role as ProjectRole }));
  }

  /** User IDs on the run-approver list of the project in scope (T-09), oldest first. */
  async listRunApproverIdsInTx(tx: Tx, scope: ProjectScope): Promise<UserId[]> {
    const rows = await tx
      .select({ userId: projectRunApprovers.userId })
      .from(projectRunApprovers)
      .innerJoin(projects, eq(projects.id, projectRunApprovers.projectId))
      .innerJoin(organizations, withOrganization)
      .where(inScope(scope))
      .orderBy(asc(projectRunApprovers.createdAt), asc(projectRunApprovers.userId));
    return rows.map((row) => row.userId as UserId);
  }

  /**
   * Live projects of the organization the user may see (Permission-Catalogue `project.view`, Yes*
   * option C): an Owner or Admin sees all, a Member only projects where they hold a role.
   * `orgRole` comes from the caller's own membership row, read in the same transaction. Archived
   * projects are included (read-only, ADR-024). By name.
   */
  listVisibleInTx(
    tx: Tx,
    scope: OrgScope,
    userId: UserId,
    orgRole: OrgRole,
  ): Promise<VisibleProjectRow[]> {
    return this.visibleInTx(tx, scope, userId, orgRole, undefined);
  }

  /** The one project, if the user may see it (same rules as `listVisibleInTx`). */
  async findVisibleInTx(
    tx: Tx,
    scope: ProjectScope,
    userId: UserId,
    orgRole: OrgRole,
  ): Promise<VisibleProjectRow | undefined> {
    const [row] = await this.visibleInTx(
      tx,
      scope,
      userId,
      orgRole,
      eq(projects.id, scope.projectId),
    );
    return row;
  }

  private async visibleInTx(
    tx: Tx,
    scope: OrgScope,
    userId: UserId,
    orgRole: OrgRole,
    extra: SQL | undefined,
  ): Promise<VisibleProjectRow[]> {
    const rows = await tx
      .select({
        id: projects.id,
        name: projects.name,
        description: projects.description,
        framework: projects.framework,
        archivedAt: projects.archivedAt,
        createdAt: projects.createdAt,
        role: projectMembers.role,
      })
      .from(projects)
      .innerJoin(organizations, withOrganization)
      .leftJoin(
        projectMembers,
        and(eq(projectMembers.projectId, projects.id), eq(projectMembers.userId, userId)),
      )
      .where(
        and(
          eq(projects.organizationId, scope.organizationId),
          isNull(projects.deletedAt),
          isNull(organizations.deletedAt),
          orgRole === "member" ? isNotNull(projectMembers.userId) : undefined,
          extra,
        ),
      )
      .orderBy(asc(projects.name), asc(projects.id));
    // The role CHECK constraint limits stored values to ProjectRole codes.
    return rows.map((row) => ({
      ...row,
      id: row.id as ProjectId,
      role: row.role as ProjectRole | null,
    }));
  }
}
