// The organization members list of the People page (#150, `org.view`): name, e-mail, role,
// join date and the projects each person works on.
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, m5, type OrgRole, type Result } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { MembershipRepository } from "../infra/membership.repository.js";
import {
  type MemberProjectRow,
  type OrgMemberListQuery,
  type OrgMemberListRow,
  OrgMemberListRepository,
} from "../infra/org-member-list.repository.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";

export interface OrgMember extends OrgMemberListRow {
  /** The signed-in user's own row. */
  readonly self: boolean;
  readonly projects: ReadonlyArray<MemberProject>;
}

export interface MemberProject extends MemberProjectRow {
  /** True when this person is the project's only PM, so they can't be removed or leave. */
  readonly solePm: boolean;
}

export interface OrgMemberPage {
  readonly items: ReadonlyArray<OrgMember>;
  /** True when another page follows the last item. */
  readonly hasMore: boolean;
  readonly roleCounts: Readonly<Record<OrgRole, number>>;
}

@Injectable()
export class OrgMembersService {
  constructor(
    private readonly database: DatabaseService,
    private readonly organizations: OrganizationsRepository,
    private readonly list: OrgMemberListRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly memberships: MembershipRepository,
  ) {}

  /**
   * Every member of the organization may read the list. An Owner or Admin sees everyone's
   * projects; a Member sees only the projects they are in themselves.
   */
  async listMembers(ctx: CallContext, query: OrgMemberListQuery): Promise<Result<OrgMemberPage>> {
    const { organizationId, actor } = ctx;
    await this.permissions.assertCan(ctx, "org.view", {
      type: "organization",
      id: organizationId,
      organizationId,
    });
    return this.database.withTransaction(async (tx): Promise<Result<OrgMemberPage>> => {
      const viewer =
        actor.kind === "user"
          ? await this.organizations.findMemberInTx(tx, { organizationId }, actor.userId)
          : undefined;
      if (!viewer) {
        return fail("notFound", "PLATFORM_NOT_FOUND", "Not found, or you don't have access.");
      }
      const rows = await this.list.listInTx(tx, organizationId, query);
      const page = rows.slice(0, query.limit);
      const seesAll = viewer.role === "owner" || viewer.role === "admin";
      const projects = await this.list.projectsOfInTx(
        tx,
        organizationId,
        page.map((row) => row.userId),
        seesAll ? undefined : viewer.userId,
      );
      const pms = await this.memberships.pmCountsInTx(tx, [
        ...new Set(projects.map((project) => project.projectId)),
      ]);
      return ok({
        items: page.map((row) => ({
          ...row,
          self: row.userId === viewer.userId,
          projects: projects
            .filter((project) => project.userId === row.userId)
            .map((project) => ({
              ...project,
              solePm: project.role === "pm" && pms.get(project.projectId) === 1,
            })),
        })),
        hasMore: rows.length > query.limit,
        roleCounts: await this.list.countByRoleInTx(tx, organizationId),
      });
    });
  }
}
