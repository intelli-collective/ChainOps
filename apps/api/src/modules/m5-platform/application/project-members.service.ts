// The member list of the project Team page (#168, `project.view`): who is on the project, with
// which role, and whether the viewer may change it. Changing a role or removing someone is
// `MembershipService` (#150); this service only reads.
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, m5, type ProjectId, type Result } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { MembershipRepository } from "../infra/membership.repository.js";
import {
  type ProjectHeader,
  type ProjectMemberListRow,
  ProjectMemberListRepository,
} from "../infra/project-member-list.repository.js";

export interface ProjectTeamMember extends ProjectMemberListRow {
  /** The signed-in user's own row. */
  readonly self: boolean;
  /** This person is the project's only PM, so they can't be removed or demoted (`SOLE_PM`). */
  readonly solePm: boolean;
}

export interface ProjectTeam {
  readonly project: ProjectHeader;
  readonly members: ReadonlyArray<ProjectTeamMember>;
}

@Injectable()
export class ProjectMembersService {
  constructor(
    private readonly database: DatabaseService,
    private readonly list: ProjectMemberListRepository,
    private readonly memberships: MembershipRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
  ) {}

  /**
   * Any project member, and an Owner or Admin of the organization, may read it (`project.view`,
   * ADR-020). A project in another organization is the same "not found" as a missing one.
   */
  async listTeam(ctx: CallContext, projectId: ProjectId): Promise<Result<ProjectTeam>> {
    await this.permissions.assertCan(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    return this.database.withTransaction(async (tx): Promise<Result<ProjectTeam>> => {
      const project = await this.list.findProjectInTx(tx, {
        organizationId: ctx.organizationId,
        projectId,
      });
      if (!project) {
        return fail("notFound", "PLATFORM_NOT_FOUND", "Not found, or you don't have access.");
      }
      const rows = await this.list.listInTx(tx, projectId);
      const pmCount = (await this.memberships.pmCountsInTx(tx, [projectId])).get(projectId) ?? 0;
      const viewer = ctx.actor.kind === "user" ? ctx.actor.userId : undefined;
      return ok({
        project,
        members: rows.map((row) => ({
          ...row,
          self: row.userId === viewer,
          solePm: row.role === "pm" && pmCount === 1,
        })),
      });
    });
  }
}
