// The members of one project for the Team page (#168). Private to M5 (ADR-002 rule 5). Every
// query takes the organization and project from `ctx` (ADR-020 rule 7, DB-27). Never selects the
// password hash or the backoff columns (T-01).
import { Injectable } from "@nestjs/common";
import type { ProjectId, ProjectRole, ProjectScope, UserId } from "@chainops/contracts";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { organizations } from "./tables/organizations.table.js";
import { projectMembers } from "./tables/project-members.table.js";
import { projects } from "./tables/projects.table.js";
import { users } from "./tables/users.table.js";

export interface ProjectMemberListRow {
  readonly userId: UserId;
  readonly fullName: string;
  readonly email: string;
  readonly role: ProjectRole;
  readonly createdAt: Date;
}

export interface ProjectHeader {
  readonly projectId: ProjectId;
  readonly name: string;
  readonly lifecycle: "active" | "archived";
}

@Injectable()
export class ProjectMemberListRepository {
  /** The project, or undefined when it is missing, deleted, or in another organization. */
  async findProjectInTx(tx: Tx, scope: ProjectScope): Promise<ProjectHeader | undefined> {
    const [row] = await tx
      .select({ id: projects.id, name: projects.name, archivedAt: projects.archivedAt })
      .from(projects)
      .innerJoin(organizations, eq(organizations.id, projects.organizationId))
      .where(
        and(
          eq(projects.id, scope.projectId),
          eq(projects.organizationId, scope.organizationId),
          isNull(projects.deletedAt),
          isNull(organizations.deletedAt),
        ),
      );
    if (!row) return undefined;
    return {
      projectId: row.id as ProjectId,
      name: row.name,
      lifecycle: row.archivedAt === null ? "active" : "archived",
    };
  }

  /** Project Managers first, then by join date; the user ID breaks ties. */
  async listInTx(tx: Tx, projectId: ProjectId): Promise<ProjectMemberListRow[]> {
    const rows = await tx
      .select({
        userId: projectMembers.userId,
        fullName: users.fullName,
        email: users.email,
        role: projectMembers.role,
        createdAt: projectMembers.createdAt,
      })
      .from(projectMembers)
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(eq(projectMembers.projectId, projectId))
      .orderBy(
        sql`case when ${projectMembers.role} = 'pm' then 0 else 1 end`,
        asc(projectMembers.createdAt),
        asc(projectMembers.userId),
      );
    return rows.map((row) => ({
      userId: row.userId as UserId,
      fullName: row.fullName,
      email: row.email,
      role: row.role as ProjectRole,
      createdAt: row.createdAt,
    }));
  }
}
