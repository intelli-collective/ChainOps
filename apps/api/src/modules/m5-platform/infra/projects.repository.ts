// Project reads for M5 services (Shared-Tables T-07, T-08, T-09). Private to M5 (ADR-002 rule 5).
// Every function takes the `ProjectScope` from `ctx` and filters by both organization and project
// (ADR-020 rule 7, DB-27): a project ID from another organization is not found. Deleted projects,
// and every project of a deleted organization, are not found (T-07, ADR-024 r4.3, ADR-029 R-01);
// archived projects are returned, and the caller decides what archive blocks (ADR-024).
import { Injectable } from "@nestjs/common";
import type { ProjectRole, ProjectScope, UserId } from "@chainops/contracts";
import { and, asc, eq, isNull, type SQL } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { projectMembers } from "./tables/project-members.table.js";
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

const withOrganization = eq(organizations.id, projects.organizationId);

@Injectable()
export class ProjectsRepository {
  /** The project in scope, or undefined when missing, in another org, or it or its org is deleted. */
  async findInTx(tx: Tx, scope: ProjectScope): Promise<ProjectRow | undefined> {
    const [row] = await tx
      .select({ project: projects })
      .from(projects)
      .innerJoin(organizations, withOrganization)
      .where(inScope(scope));
    return row?.project;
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
}
