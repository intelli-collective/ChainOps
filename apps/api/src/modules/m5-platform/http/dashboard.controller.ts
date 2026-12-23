// GET /api/v1/projects/{projectId}/dashboard — the project at a glance (C-034, ADR-027 rule 6,
// #294 / P-50). The caller and the project come from the session and the route (BE-20). Read-only,
// so an archived project still answers (ADR-024). A failing section comes back as "unavailable"
// inside a 200; the page never fails as a whole (rule 6.3).
import { Controller, Get, Inject, Param, Req } from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { m5, type ProjectId } from "@chainops/contracts";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { DashboardService, type ProjectDashboardView } from "../application/dashboard.service.js";
import { projectDashboard } from "./dashboard.schema.js";

@Controller("projects/:projectId/dashboard")
export class DashboardController {
  constructor(
    private readonly dashboard: DashboardService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  /**
   * `project.view` is the one permission check at the top (rule 6.2): any member of the project.
   * The activity section needs `audit.view` on top of that and answers on its own when it is
   * missing.
   */
  @Get()
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: projectDashboard })
  async get(
    // Declared so the OpenAPI document (and the typed client) carry the path parameter. No UUID
    // pipe: a malformed ID is the same 404 as an unknown one (API-06), resolved below.
    @Param("projectId") _projectId: string,
    @Req() request: unknown,
  ): Promise<ProjectDashboardView> {
    // Resolves the project through the caller's own memberships: an unknown, deleted, malformed
    // or another tenant's ID is the same 404 (API-06).
    const ctx = await this.contexts.fromRequest(request);
    return this.dashboard.getDashboard(ctx, ctx.projectId as ProjectId);
  }
}
