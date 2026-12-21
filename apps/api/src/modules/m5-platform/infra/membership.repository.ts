// Membership writes and their locks (Shared-Tables T-05, T-07, T-08, T-09; ADR-027 rule 4).
// Private to M5 (ADR-002 rule 5). Every command locks the project rows it may leave without a PM
// (in ID order) before it counts PMs, so two removals can't both pass the sole-PM check.
import { Injectable } from "@nestjs/common";
import type {
  OrganizationId,
  OrgRole,
  ProjectId,
  ProjectRole,
  ProjectScope,
  UserId,
} from "@chainops/contracts";
import { and, asc, count, eq, inArray, isNull } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { organizationMembers } from "./tables/organization-members.table.js";
import { organizations } from "./tables/organizations.table.js";
import { projectMembers } from "./tables/project-members.table.js";
import { projectRunApprovers } from "./tables/project-run-approvers.table.js";
import { projects } from "./tables/projects.table.js";

export interface LockedProject {
  readonly id: ProjectId;
  readonly name: string;
  readonly archived: boolean;
}

const lockedColumns = { id: projects.id, name: projects.name, archivedAt: projects.archivedAt };

const toLocked = (row: { id: string; name: string; archivedAt: Date | null }): LockedProject => ({
  id: row.id as ProjectId,
  name: row.name,
  archived: row.archivedAt !== null,
});

@Injectable()
export class MembershipRepository {
  /**
   * The member's role with the row locked; undefined when none or the organization is gone.
   * "share" only holds the row as it is until commit: removals and role changes wait.
   */
  async lockOrgMemberInTx(
    tx: Tx,
    organizationId: OrganizationId,
    userId: UserId,
    strength: "update" | "share" = "update",
  ): Promise<OrgRole | undefined> {
    // A subquery, not a join: the lock is on the membership row only.
    const live = tx
      .select({ id: organizations.id })
      .from(organizations)
      .where(isNull(organizations.deletedAt));
    const [row] = await tx
      .select({ role: organizationMembers.role })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.userId, userId),
          inArray(organizationMembers.organizationId, live),
        ),
      )
      .for(strength);
    // The role CHECK constraint limits stored values to OrgRole codes.
    return row?.role as OrgRole | undefined;
  }

  /** The organization's live projects the user is a member of, locked in ID order. */
  async lockMemberProjectsInTx(
    tx: Tx,
    organizationId: OrganizationId,
    userId: UserId,
  ): Promise<LockedProject[]> {
    const theirs = tx
      .select({ projectId: projectMembers.projectId })
      .from(projectMembers)
      .where(eq(projectMembers.userId, userId));
    const rows = await tx
      .select(lockedColumns)
      .from(projects)
      .where(
        and(
          eq(projects.organizationId, organizationId),
          isNull(projects.deletedAt),
          inArray(projects.id, theirs),
        ),
      )
      .orderBy(asc(projects.id))
      .for("no key update");
    return rows.map(toLocked);
  }

  /** The project in scope, locked; undefined when it is missing or deleted. */
  async lockProjectInTx(tx: Tx, scope: ProjectScope): Promise<LockedProject | undefined> {
    const [row] = await tx
      .select(lockedColumns)
      .from(projects)
      .where(
        and(
          eq(projects.id, scope.projectId),
          eq(projects.organizationId, scope.organizationId),
          isNull(projects.deletedAt),
        ),
      )
      .for("no key update");
    return row && toLocked(row);
  }

  /** The user's role in each of these projects. Read after the lock, so it sees what committed. */
  async projectRolesInTx(
    tx: Tx,
    projectIds: ReadonlyArray<ProjectId>,
    userId: UserId,
  ): Promise<ReadonlyMap<ProjectId, ProjectRole>> {
    if (projectIds.length === 0) return new Map();
    const rows = await tx
      .select({ projectId: projectMembers.projectId, role: projectMembers.role })
      .from(projectMembers)
      .where(
        and(inArray(projectMembers.projectId, [...projectIds]), eq(projectMembers.userId, userId)),
      );
    return new Map(rows.map((row) => [row.projectId as ProjectId, row.role as ProjectRole]));
  }

  /** How many PMs each of these projects has. Call with the project rows locked. */
  async pmCountsInTx(
    tx: Tx,
    projectIds: ReadonlyArray<ProjectId>,
  ): Promise<ReadonlyMap<ProjectId, number>> {
    if (projectIds.length === 0) return new Map();
    const rows = await tx
      .select({ projectId: projectMembers.projectId, pms: count() })
      .from(projectMembers)
      .where(and(inArray(projectMembers.projectId, [...projectIds]), eq(projectMembers.role, "pm")))
      .groupBy(projectMembers.projectId);
    return new Map(rows.map((row) => [row.projectId as ProjectId, row.pms]));
  }

  /** True when the user was on the project's run-approver list. */
  async removeRunApproverInTx(tx: Tx, projectId: ProjectId, userId: UserId): Promise<boolean> {
    const removed = await tx
      .delete(projectRunApprovers)
      .where(
        and(eq(projectRunApprovers.projectId, projectId), eq(projectRunApprovers.userId, userId)),
      )
      .returning({ userId: projectRunApprovers.userId });
    return removed.length > 0;
  }

  /** Call after `removeRunApproverInTx`: the approver row references the membership. */
  async deleteProjectMemberInTx(tx: Tx, projectId: ProjectId, userId: UserId): Promise<void> {
    await tx
      .delete(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)));
  }

  async deleteOrgMemberInTx(tx: Tx, organizationId: OrganizationId, userId: UserId): Promise<void> {
    await tx
      .delete(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.userId, userId),
        ),
      );
  }

  async setOrgRoleInTx(
    tx: Tx,
    organizationId: OrganizationId,
    userId: UserId,
    role: OrgRole,
  ): Promise<void> {
    await tx
      .update(organizationMembers)
      .set({ role, updatedAt: new Date() })
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          eq(organizationMembers.userId, userId),
        ),
      );
  }

  async setProjectRoleInTx(
    tx: Tx,
    projectId: ProjectId,
    userId: UserId,
    role: ProjectRole,
  ): Promise<void> {
    await tx
      .update(projectMembers)
      .set({ role, updatedAt: new Date() })
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.userId, userId)));
  }
}
