// POST /api/v1/orgs, GET /api/v1/orgs, GET /api/v1/orgs/{slug}/projects and
// GET /api/v1/orgs/{slug}/projects/{projectId}/permissions (M5.3.F01/F02, IMP-M5-006, #144).
// The caller is always the session user (BE-20); no user or organization ID comes from the client.
import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common";
import type { m5 } from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { OrgsService } from "../application/orgs.service.js";
import type { MyOrganizationRow } from "../infra/organizations.repository.js";
import type { VisibleProjectRow } from "../infra/projects.repository.js";
import { type CreateOrganizationBody, createOrganizationBody } from "./orgs.schema.js";
import { CurrentSession } from "./session.guard.js";
import type { AuthenticatedSession } from "../application/session.service.js";

/** ASSUMPTION: response shapes are M5-internal until the web ticket needs them in contracts. */
export interface OrganizationResponse {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly teamSize: string;
  /** The caller's own role in it. */
  readonly role: MyOrganizationRow["role"];
}

export interface ProjectResponse {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly framework: string;
  readonly lifecycle: "active" | "archived";
  readonly createdAt: string;
  /** The caller's own project role; null for an Owner or Admin without one. */
  readonly role: VisibleProjectRow["role"];
}

export interface OrgProjectsResponse {
  readonly organization: OrganizationResponse;
  readonly projects: ReadonlyArray<ProjectResponse>;
}

const toOrganization = (row: MyOrganizationRow): OrganizationResponse => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  teamSize: row.teamSize,
  role: row.role,
});

const toProject = (row: VisibleProjectRow): ProjectResponse => ({
  id: row.id,
  name: row.name,
  description: row.description,
  framework: row.framework,
  lifecycle: row.archivedAt === null ? "active" : "archived",
  createdAt: row.createdAt.toISOString(),
  role: row.role,
});

@Controller("orgs")
export class OrgsController {
  constructor(private readonly orgs: OrgsService) {}

  /**
   * 201 with the new organization; the caller is its only Owner (FR-M5-034, BR-024).
   * ASSUMPTION: no `@Requires`: there is no `org.create` action (see OrgsService), so the global
   * SessionGuard is the only check, as for `GET /auth/me`. Owner to confirm.
   */
  @Post()
  @HttpCode(201)
  async create(
    @CurrentSession() session: AuthenticatedSession,
    @Body({ schema: createOrganizationBody }) body: CreateOrganizationBody,
  ): Promise<OrganizationResponse> {
    const result = await this.orgs.createOrganization(session.userId, body);
    if (!result.ok) {
      if (result.error.category === "denied") throw toProblem(result.error);
      // Every other refusal here is about the slug: show it on that field (API-11).
      throw new ValidationFailedError([
        { path: "slug", code: result.error.code, message: result.error.message },
      ]);
    }
    return toOrganization(result.value);
  }

  /** The caller's own organizations. ASSUMPTION: session only, like `create`. */
  @Get()
  async listMine(
    @CurrentSession() session: AuthenticatedSession,
  ): Promise<{ readonly items: ReadonlyArray<OrganizationResponse> }> {
    const rows = await this.orgs.listMine(session.userId);
    return { items: rows.map(toOrganization) };
  }

  @Requires("org.view")
  @Get(":slug/projects")
  async listProjects(
    @CurrentSession() session: AuthenticatedSession,
    @Param("slug") slug: string,
  ): Promise<OrgProjectsResponse> {
    const result = await this.orgs.listProjects(session.userId, slug);
    if (!result.ok) throw toProblem(result.error);
    return {
      organization: toOrganization(result.value.organization),
      projects: result.value.projects.map(toProject),
    };
  }

  @Requires("project.view")
  @Get(":slug/projects/:projectId/permissions")
  async projectPermissions(
    @CurrentSession() session: AuthenticatedSession,
    @Param("slug") slug: string,
    @Param("projectId") projectId: string,
  ): Promise<{ readonly items: ReadonlyArray<m5.ActionAvailability> }> {
    const result = await this.orgs.projectPermissions(session.userId, slug, projectId);
    if (!result.ok) throw toProblem(result.error);
    return { items: result.value };
  }
}
