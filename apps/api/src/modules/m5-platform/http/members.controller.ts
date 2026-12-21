// GET /api/v1/orgs/{slug}/members, POST .../members/{userId}/set-role,
// DELETE .../members/{userId} and POST /api/v1/orgs/{slug}/leave (#150, C-030, ADR-027 rule 4).
// The organization and the caller come from the session and the route (BE-20). `@Requires` is the
// route marker (ADR-020 rule 1.4); the services make the check.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { m5, type OrgRole, type ProjectRole, type UserId } from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { fail, toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { MembershipService } from "../application/membership.service.js";
import { decodeInboxCursor, encodeInboxCursor } from "../application/notification-inbox.service.js";
import { type OrgMember, OrgMembersService } from "../application/org-members.service.js";
import {
  type ListMembersQuery,
  listMembersQuery,
  type SetRoleBody,
  setRoleBody,
} from "./members.schema.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MemberResponse {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: OrgRole;
  readonly joinedAt: string;
  /** The signed-in user's own row. */
  readonly self: boolean;
  readonly projects: ReadonlyArray<{
    readonly projectId: string;
    readonly name: string;
    readonly role: ProjectRole;
    /** This person is the project's only PM (Error-Codes `SOLE_PM`). */
    readonly solePm: boolean;
  }>;
}

export interface MemberListResponse {
  readonly items: ReadonlyArray<MemberResponse>;
  readonly nextCursor: string | null;
  /** Members of each role in the whole organization, whatever the search. */
  readonly roleCounts: Readonly<Record<OrgRole, number>>;
}

const toMember = (member: OrgMember): MemberResponse => ({
  userId: member.userId,
  name: member.fullName,
  email: member.email,
  role: member.role,
  joinedAt: member.createdAt.toISOString(),
  self: member.self,
  projects: member.projects.map(({ projectId, name, role, solePm }) => ({
    projectId,
    name,
    role,
    solePm,
  })),
});

@Controller("orgs/:slug")
export class MembersController {
  constructor(
    private readonly members: OrgMembersService,
    private readonly memberships: MembershipService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("org.view")
  @Get("members")
  async list(
    @Param("slug") _slug: string,
    @Query({ schema: listMembersQuery }) query: ListMembersQuery,
    @Req() request: unknown,
  ): Promise<MemberListResponse> {
    const ctx = await this.contexts.fromRequest(request);
    const cursor = query.cursor === undefined ? undefined : decodeInboxCursor(query.cursor);
    if (cursor === null) {
      throw new ValidationFailedError([
        { path: "cursor", code: "PLATFORM_VALIDATION_FAILED", message: "Invalid cursor." },
      ]);
    }
    const result = await this.members.listMembers(ctx, {
      limit: query.limit,
      ...(cursor ? { cursor } : {}),
      ...(query.q ? { q: query.q } : {}),
      ...(query.role ? { role: query.role } : {}),
    });
    if (!result.ok) throw toProblem(result.error);
    const last = result.value.items.at(-1);
    return {
      items: result.value.items.map(toMember),
      nextCursor:
        result.value.hasMore && last
          ? encodeInboxCursor({
              createdAt: last.createdAt,
              createdAtText: last.createdAtText,
              id: last.userId,
            })
          : null,
      roleCounts: result.value.roleCounts,
    };
  }

  /** Owner and Admin; the Owner's own role can't be changed here. */
  @Requires("org.manage")
  @Post("members/:userId/set-role")
  @HttpCode(204)
  async setRole(
    @Param("slug") _slug: string,
    @Param("userId") userId: string,
    @Body({ schema: setRoleBody }) body: SetRoleBody,
    @Req() request: unknown,
  ): Promise<void> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.memberships.changeOrgRole(ctx, {
      userId: userIdOf(userId),
      role: body.role,
    });
    if (!result.ok) throw toProblem(result.error);
  }

  @Requires("org.member.remove")
  @Delete("members/:userId")
  @HttpCode(204)
  async remove(
    @Param("slug") _slug: string,
    @Param("userId") userId: string,
    @Req() request: unknown,
  ): Promise<void> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.memberships.removeOrgMember(ctx, {
      organizationId: ctx.organizationId,
      userId: userIdOf(userId),
    });
    if (!result.ok) throw toProblem(result.error);
  }

  @Requires("org.leave")
  @Post("leave")
  @HttpCode(204)
  async leave(@Param("slug") _slug: string, @Req() request: unknown): Promise<void> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.memberships.leaveOrganization(ctx, {
      organizationId: ctx.organizationId,
    });
    if (!result.ok) throw toProblem(result.error);
  }
}

/** A malformed ID is the same 404 as an unknown one (API-06); it never reaches the database. */
function userIdOf(value: string): UserId {
  if (!UUID.test(value)) {
    const failure = fail("notFound", "PLATFORM_NOT_FOUND", "Not found, or you don't have access.");
    if (!failure.ok) throw toProblem(failure.error);
  }
  return value.toLowerCase() as UserId;
}
