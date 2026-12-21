// Create an organization, list my organizations, list an organization's projects and the actions
// a user may take in a project (M5.3.F01/F02, FR-M5-033…037, BR-024, IMP-M5-006, #144).
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  m5,
  type OrganizationId,
  type ProjectId,
  type Result,
  type UserId,
} from "@chainops/contracts";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { toActionAvailability } from "../domain/action-availability.js";
import { checkOrgSlug, normalizeOrgSlug, type TeamSize } from "../domain/org-slug.rules.js";
import { USER_ACTION_RULES } from "../domain/permissions.matrix.js";
import {
  type MyOrganizationRow,
  OrganizationsRepository,
} from "../infra/organizations.repository.js";
import { ProjectsRepository, type VisibleProjectRow } from "../infra/projects.repository.js";
import { UsersRepository } from "../infra/users.repository.js";

export interface CreateOrganizationInput {
  readonly name: string;
  readonly slug: string;
  readonly teamSize: TeamSize;
}

export interface ProjectList {
  readonly organization: MyOrganizationRow;
  readonly projects: ReadonlyArray<VisibleProjectRow>;
}

/** Error-Codes.md `PLATFORM_NOT_FOUND`: never says which of "missing" or "not yours". */
const NOT_FOUND_MESSAGE = "Not found, or you don't have access.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const SLUG_MESSAGES = {
  invalid: "Use 3–40 lowercase letters, numbers and single hyphens.",
  reserved: "This name is reserved. Choose another.",
  taken: "An organization with this URL name already exists.",
} as const;

/**
 * Project-scope actions the shell asks about, in catalogue order (rows 10–33). Taken from the
 * permission matrix so a new project action shows up here without a second list.
 */
export const PROJECT_AVAILABILITY_ACTIONS: ReadonlyArray<m5.PermissionAction> = (
  Object.keys(USER_ACTION_RULES) as m5.PermissionAction[]
).filter((action) => USER_ACTION_RULES[action].scope === "project");

@Injectable()
export class OrgsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly organizations: OrganizationsRepository,
    private readonly projects: ProjectsRepository,
    // The facade, as every other module sees it (C-001): `can()` stays the one decision point.
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly contexts: CallContextFactory,
    private readonly users: UsersRepository,
    private readonly config: ConfigService,
  ) {}

  /**
   * ADR-019 rule 9.3: an unverified account may not create an organization where the instance
   * requires verification. The permission service cannot say this: there is no action for it.
   */
  private async mayCreate(userId: UserId): Promise<boolean> {
    if (this.config.get<string>("CHAINOPS_EMAIL_VERIFICATION") !== "required") return true;
    const account = await this.users.findProfile(this.database.db, userId);
    return account !== undefined && account.emailVerifiedAt !== null;
  }

  /**
   * One transaction: the organization and its only Owner (FR-M5-034, BR-024).
   * ASSUMPTION: needs only a live session (no `org.create` action exists in the Permission
   * Catalogue; FR-M5-035 lets any user create one, also at first sign-in). No audit event:
   * Jobs-and-Events lists no `m5.org.created` (M5.3.F01 "None specified"). If the owners add
   * either, this is the one place to change.
   */
  async createOrganization(
    userId: UserId,
    input: CreateOrganizationInput,
  ): Promise<Result<MyOrganizationRow>> {
    if (!(await this.mayCreate(userId))) {
      return fail("denied", "M5_EMAIL_NOT_VERIFIED", "Verify your e-mail address to continue.");
    }
    const slug = normalizeOrgSlug(input.slug);
    const problem = checkOrgSlug(slug);
    if (problem) {
      return fail("invalidInput", "PLATFORM_VALIDATION_FAILED", SLUG_MESSAGES[problem]);
    }
    const created = await this.database.withTransaction((tx) =>
      this.organizations.insertWithOwnerInTx(tx, {
        name: input.name.trim(),
        slug,
        teamSize: input.teamSize,
        creatorUserId: userId,
      }),
    );
    // ASSUMPTION: no catalogue code exists for a taken slug (an `M5_ORG_SLUG_TAKEN` would need
    // the lead, R4), so it reuses PLATFORM_VALIDATION_FAILED; the controller attaches it to `slug`.
    if (created === "slug_taken") {
      return fail("conflict", "PLATFORM_VALIDATION_FAILED", SLUG_MESSAGES.taken);
    }
    return ok(created);
  }

  /** Only the caller's own memberships (FR-M5-036, FR-M5-037). */
  listMine(userId: UserId): Promise<MyOrganizationRow[]> {
    return this.database.withTransaction((tx) => this.organizations.listForUserInTx(tx, userId));
  }

  /**
   * `notFound` for an unknown slug, a deleted organization or a non-member alike. A member
   * then passes `org.view` (K2: a verified e-mail where the instance requires one).
   */
  async listProjects(userId: UserId, slug: string): Promise<Result<ProjectList>> {
    const organization = await this.database.withTransaction((tx) =>
      this.organizations.findBySlugForUserInTx(tx, normalizeOrgSlug(slug), userId),
    );
    if (!organization) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    const organizationId = organization.id;
    await this.permissions.assertCan(
      this.contexts.create({ actor: { kind: "user", userId }, organizationId }),
      "org.view",
      { type: "organization", id: organizationId, organizationId },
    );
    const projects = await this.database.withTransaction((tx) =>
      this.projects.listVisibleInTx(tx, { organizationId }, userId, organization.role),
    );
    return ok({ organization, projects });
  }

  /**
   * What the shell may show for `projectId` (ADR-027 rule 5): one `can()` answer per project
   * action, turned into shown / disabled / hidden. The project is found only through the
   * caller's own organization and project visibility, so an ID from another organization, a
   * project the Member has no role in and a deleted project are the same 404 (API-06).
   * ASSUMPTION: `run.approve` is answered without a run, so it never reports
   * SELF_APPROVAL_DISABLED here; the run screen asks per run (M4).
   */
  async projectPermissions(
    userId: UserId,
    slug: string,
    rawProjectId: string,
  ): Promise<Result<ReadonlyArray<m5.ActionAvailability>>> {
    // A path value that is not a UUID is "not found", never a database error (API-06).
    const projectId = rawProjectId.toLowerCase();
    if (!UUID.test(projectId)) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    const scoped = await this.database.withTransaction(async (tx) => {
      const organization = await this.organizations.findBySlugForUserInTx(
        tx,
        normalizeOrgSlug(slug),
        userId,
      );
      if (!organization) return undefined;
      const visible = await this.projects.findVisibleInTx(
        tx,
        { organizationId: organization.id, projectId: projectId as ProjectId },
        userId,
        organization.role,
      );
      return visible ? organization : undefined;
    });
    if (!scoped) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);

    const organizationId: OrganizationId = scoped.id;
    const id = projectId as ProjectId;
    const ctx = this.contexts.create({
      actor: { kind: "user", userId },
      organizationId,
      projectId: id,
    });
    const decisions = await this.permissions.evaluateMany(ctx, PROJECT_AVAILABILITY_ACTIONS, {
      type: "project",
      id,
      organizationId,
      projectId: id,
    });
    return ok(
      PROJECT_AVAILABILITY_ACTIONS.map((action) =>
        toActionAvailability(
          action,
          decisions.get(action) ?? { allowed: false, reason: "ROLE_INSUFFICIENT" },
          scoped.role,
        ),
      ),
    );
  }
}
