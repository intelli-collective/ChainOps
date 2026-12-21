// The organization members list for the People page (#150). Private to M5 (ADR-002 rule 5).
// Every query takes the organization from `ctx` (ADR-020 rule 7, DB-27). Never selects the
// password hash or the backoff columns (T-01).
import { Injectable } from "@nestjs/common";
import type { OrganizationId, OrgRole, ProjectId, ProjectRole, UserId } from "@chainops/contracts";
import { and, asc, count, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { organizationMembers } from "./tables/organization-members.table.js";
import { projectMembers } from "./tables/project-members.table.js";
import { projects } from "./tables/projects.table.js";
import { users } from "./tables/users.table.js";

export interface OrgMemberListRow {
  readonly userId: UserId;
  readonly fullName: string;
  readonly email: string;
  readonly role: OrgRole;
  readonly createdAt: Date;
  /** `createdAt` with microseconds, for the keyset cursor (a JS date keeps only milliseconds). */
  readonly createdAtText: string;
}

export interface MemberProjectRow {
  readonly userId: UserId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly role: ProjectRole;
}

export interface OrgMemberListQuery {
  readonly limit: number;
  readonly cursor?: { readonly createdAt: string; readonly id: string };
  /** Part of a name or an e-mail address. */
  readonly q?: string;
  readonly role?: OrgRole;
}

/** `%`, `_` and `\` in the search text are literal characters, not patterns. */
const contains = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

@Injectable()
export class OrgMemberListRepository {
  /** Oldest member first; returns one row more than `limit` when there is a next page. */
  async listInTx(
    tx: Tx,
    organizationId: OrganizationId,
    query: OrgMemberListQuery,
  ): Promise<OrgMemberListRow[]> {
    const { cursor, q, role } = query;
    const rows = await tx
      .select({
        userId: organizationMembers.userId,
        fullName: users.fullName,
        email: users.email,
        role: organizationMembers.role,
        createdAt: organizationMembers.createdAt,
        createdAtText: sql<string>`to_char(${organizationMembers.createdAt} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
      })
      .from(organizationMembers)
      .innerJoin(users, eq(users.id, organizationMembers.userId))
      .where(
        and(
          eq(organizationMembers.organizationId, organizationId),
          role === undefined ? undefined : eq(organizationMembers.role, role),
          q === undefined
            ? undefined
            : or(ilike(users.fullName, contains(q)), ilike(users.email, contains(q))),
          cursor === undefined
            ? undefined
            : sql`(${organizationMembers.createdAt}, ${organizationMembers.userId}) > (${cursor.createdAt}::timestamptz, ${cursor.id}::uuid)`,
        ),
      )
      .orderBy(asc(organizationMembers.createdAt), asc(organizationMembers.userId))
      .limit(query.limit + 1);
    // The role CHECK constraint limits stored values to OrgRole codes.
    return rows.map((row) => ({
      ...row,
      userId: row.userId as UserId,
      role: row.role as OrgRole,
    }));
  }

  /** How many members have each role, whatever the search. */
  async countByRoleInTx(tx: Tx, organizationId: OrganizationId): Promise<Record<OrgRole, number>> {
    const rows = await tx
      .select({ role: organizationMembers.role, members: count() })
      .from(organizationMembers)
      .where(eq(organizationMembers.organizationId, organizationId))
      .groupBy(organizationMembers.role);
    const counts: Record<OrgRole, number> = { owner: 0, admin: 0, member: 0 };
    for (const row of rows) counts[row.role as OrgRole] = row.members;
    return counts;
  }

  /**
   * The live projects of these people in the organization, by project name. `visibleTo` limits
   * them to the projects that user is a member of (`org.view`: each user sees projects they may
   * read).
   */
  async projectsOfInTx(
    tx: Tx,
    organizationId: OrganizationId,
    userIds: ReadonlyArray<UserId>,
    visibleTo?: UserId,
  ): Promise<MemberProjectRow[]> {
    if (userIds.length === 0) return [];
    const rows = await tx
      .select({
        userId: projectMembers.userId,
        projectId: projects.id,
        name: projects.name,
        role: projectMembers.role,
      })
      .from(projectMembers)
      .innerJoin(projects, eq(projects.id, projectMembers.projectId))
      .where(
        and(
          eq(projects.organizationId, organizationId),
          isNull(projects.deletedAt),
          inArray(projectMembers.userId, [...userIds]),
          visibleTo === undefined
            ? undefined
            : inArray(
                projects.id,
                tx
                  .select({ projectId: projectMembers.projectId })
                  .from(projectMembers)
                  .where(eq(projectMembers.userId, visibleTo)),
              ),
        ),
      )
      .orderBy(asc(projects.name), asc(projects.id));
    return rows.map((row) => ({
      userId: row.userId as UserId,
      projectId: row.projectId as ProjectId,
      name: row.name,
      role: row.role as ProjectRole,
    }));
  }
}
