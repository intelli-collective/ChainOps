// Member look-ups for the C-003 members directory (Shared-Tables T-01, T-07, T-08).
// Private to M5 (ADR-002 rule 5). Project reads take the `ProjectScope` and filter by both
// organization and project (ADR-020 rule 7, DB-27); a deleted project, or a project of a deleted
// organization, is out of scope and has no members. Archived projects stay in scope: the caller
// decides what archive blocks (ADR-024).
import { Injectable } from "@nestjs/common";
import type { ProjectScope, UserId } from "@chainops/contracts";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { organizations } from "./tables/organizations.table.js";
import { projectMembers } from "./tables/project-members.table.js";
import { projects } from "./tables/projects.table.js";
import { users } from "./tables/users.table.js";

/** Only what the directory shows: never the hash or the backoff columns (T-01). */
export interface UserSummaryRow {
  readonly id: UserId;
  readonly fullName: string;
  readonly email: string;
}

const inScope = (scope: ProjectScope) =>
  and(
    eq(projects.id, scope.projectId),
    eq(projects.organizationId, scope.organizationId),
    isNull(projects.deletedAt),
    isNull(organizations.deletedAt),
  );

@Injectable()
export class MembersRepository {
  /**
   * The current member of the project in scope whose stored e-mail equals `normalizedEmail`.
   * `users.email` is stored normalized (T-01 check), so the caller normalizes and this compares
   * with `=`, which uses the unique index.
   */
  async findMemberByEmailInTx(
    tx: Tx,
    scope: ProjectScope,
    normalizedEmail: string,
  ): Promise<UserId | undefined> {
    const [row] = await tx
      .select({ userId: projectMembers.userId })
      .from(projectMembers)
      .innerJoin(projects, eq(projects.id, projectMembers.projectId))
      .innerJoin(organizations, eq(organizations.id, projects.organizationId))
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(and(inScope(scope), eq(users.email, normalizedEmail)));
    return row?.userId as UserId | undefined;
  }

  /** The subset of `userIds` that are current members of the project in scope (any order). */
  async filterMembersInTx(
    tx: Tx,
    scope: ProjectScope,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlySet<UserId>> {
    if (userIds.length === 0) return new Set();
    const rows = await tx
      .select({ userId: projectMembers.userId })
      .from(projectMembers)
      .innerJoin(projects, eq(projects.id, projectMembers.projectId))
      .innerJoin(organizations, eq(organizations.id, projects.organizationId))
      .where(and(inScope(scope), inArray(projectMembers.userId, [...userIds])));
    return new Set(rows.map((row) => row.userId as UserId));
  }

  /** One read for all `userIds`. Unknown IDs are absent; a removed member still resolves. */
  async findSummariesInTx(tx: Tx, userIds: ReadonlyArray<UserId>): Promise<UserSummaryRow[]> {
    if (userIds.length === 0) return [];
    const rows = await tx
      .select({ id: users.id, fullName: users.fullName, email: users.email })
      .from(users)
      .where(inArray(users.id, [...userIds]))
      .orderBy(asc(users.id));
    return rows.map((row) => ({ id: row.id as UserId, fullName: row.fullName, email: row.email }));
  }
}
