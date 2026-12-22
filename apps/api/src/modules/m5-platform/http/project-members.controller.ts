// GET /api/v1/projects/{projectId}/members, POST .../members/{userId}/set-role and
// DELETE .../members/{userId} (#168, C-030, ADR-027 rule 4). The caller is always the session
// user (BE-20). `@Requires` is the route marker (ADR-020 rule 1.4); the services make the check.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from "@nestjs/common";
import { m5, type ProjectId, type ProjectRole, type UserId } from "@chainops/contracts";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { MembershipService } from "../application/membership.service.js";
import {
  type ProjectTeamMember,
  ProjectMembersService,
} from "../application/project-members.service.js";
import { type SetProjectRoleBody, setProjectRoleBody } from "./members.schema.js";

export interface ProjectMemberResponse {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: ProjectRole;
  readonly joinedAt: string;
  /** The signed-in user's own row. */
  readonly self: boolean;
  /** This person is the project's only PM (Error-Codes `SOLE_PM`). */
  readonly solePm: boolean;
}

export interface ProjectTeamResponse {
  readonly project: {
    readonly id: string;
    readonly name: string;
    readonly lifecycle: "active" | "archived";
  };
  readonly items: ReadonlyArray<ProjectMemberResponse>;
}

const toMember = (member: ProjectTeamMember): ProjectMemberResponse => ({
  userId: member.userId,
  name: member.fullName,
  email: member.email,
  role: member.role,
  joinedAt: member.createdAt.toISOString(),
  self: member.self,
  solePm: member.solePm,
});

const projectIdPipe = new ParseUUIDPipe({ version: "7" });
const userIdPipe = new ParseUUIDPipe();

@Controller("projects/:projectId/members")
export class ProjectMembersController {
  constructor(
    private readonly team: ProjectMembersService,
    private readonly memberships: MembershipService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("project.view")
  @Get()
  async list(
    @Param("projectId", projectIdPipe) projectId: ProjectId,
    @Req() request: unknown,
  ): Promise<ProjectTeamResponse> {
    const result = await this.team.listTeam(await this.contexts.fromRequest(request), projectId);
    if (!result.ok) throw toProblem(result.error);
    const { project, members } = result.value;
    return {
      project: { id: project.projectId, name: project.name, lifecycle: project.lifecycle },
      items: members.map(toMember),
    };
  }

  /** The PM, and an Owner or Admin of the organization. The last PM can't be demoted. */
  @Requires("project.member.manage")
  @Post(":userId/set-role")
  @HttpCode(204)
  async setRole(
    @Param("projectId", projectIdPipe) projectId: ProjectId,
    @Param("userId", userIdPipe) userId: string,
    @Body({ schema: setProjectRoleBody }) body: SetProjectRoleBody,
    @Req() request: unknown,
  ): Promise<void> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.memberships.changeProjectRole(ctx, {
      projectId,
      userId: userId.toLowerCase() as UserId,
      role: body.role,
    });
    if (!result.ok) throw toProblem(result.error);
  }

  @Requires("project.member.manage")
  @Delete(":userId")
  @HttpCode(204)
  async remove(
    @Param("projectId", projectIdPipe) projectId: ProjectId,
    @Param("userId", userIdPipe) userId: string,
    @Req() request: unknown,
  ): Promise<void> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.memberships.removeProjectMember(ctx, {
      projectId,
      userId: userId.toLowerCase() as UserId,
    });
    if (!result.ok) throw toProblem(result.error);
  }
}
