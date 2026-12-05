// Live facts for the permission service that the tenancy repositories don't already answer
// (ADR-020 rules 1.5, 4.4; Permission-Catalogue K1, K2, K10). Private to M5 (ADR-002 rule 5).
// Deleted projects and deleted organizations never count (ADR-024 rules 3, 4.3).
import { Injectable } from "@nestjs/common";
import type { OrganizationId, ProjectId, UserId } from "@chainops/contracts";
import { and, count, eq, inArray, isNull } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { organizations } from "./tables/organizations.table.js";
import { projectMembers } from "./tables/project-members.table.js";
import { projects } from "./tables/projects.table.js";
import { users } from "./tables/users.table.js";

export interface UserAuthFacts {
  readonly emailVerified: boolean;
}

@Injectable()
export class PermissionFactsRepository {
  /** K1/K2: the user, or undefined when the row does not exist. */
  async findUserInTx(tx: Tx, userId: UserId): Promise<UserAuthFacts | undefined> {
    const [row] = await tx
      .select({ emailVerifiedAt: users.emailVerifiedAt })
      .from(users)
      .where(eq(users.id, userId));
    return row && { emailVerified: row.emailVerifiedAt !== null };
  }

  /**
   * K10: IDs of the live projects of the organization where `userId` is the only PM.
   * Removing or demoting this person would leave those projects without a PM.
   */
  async soleProjectPmInOrgInTx(
    tx: Tx,
    organizationId: OrganizationId,
    userId: UserId,
  ): Promise<ProjectId[]> {
    const ownPmProjects = tx
      .select({ projectId: projectMembers.projectId })
      .from(projectMembers)
      .innerJoin(projects, eq(projects.id, projectMembers.projectId))
      .innerJoin(organizations, eq(organizations.id, projects.organizationId))
      .where(
        and(
          eq(projects.organizationId, organizationId),
          isNull(projects.deletedAt),
          isNull(organizations.deletedAt),
          eq(projectMembers.userId, userId),
          eq(projectMembers.role, "pm"),
        ),
      );
    const rows = await tx
      .select({ projectId: projectMembers.projectId, pms: count() })
      .from(projectMembers)
      .where(and(inArray(projectMembers.projectId, ownPmProjects), eq(projectMembers.role, "pm")))
      .groupBy(projectMembers.projectId);
    return rows.filter((row) => row.pms === 1).map((row) => row.projectId as ProjectId);
  }
}
