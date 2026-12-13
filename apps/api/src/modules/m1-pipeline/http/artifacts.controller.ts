// GET /api/v1/projects/{projectId}/runs/{runNumber}/artifacts (M1.5.F01, F-03a, C-017).
// Read-only, so an archived project still answers (ADR-024).
import { Controller, Get, Inject, Param, ParseIntPipe, ParseUUIDPipe, Req } from "@nestjs/common";
import { type CallContext, m5, type ProjectId } from "@chainops/contracts";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type RunArtifacts,
  ArtifactsQueryService,
} from "../application/artifacts-query.service.js";

const notFound = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Run not found." });

@Controller("projects/:projectId/runs/:runNumber/artifacts")
export class ArtifactsController {
  constructor(
    private readonly artifacts: ArtifactsQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("project.view")
  @Get()
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("runNumber", ParseIntPipe) runNumber: number,
    @Req() request: unknown,
  ): Promise<RunArtifacts> {
    const ctx = await this.projectContext(request, projectId);
    if (runNumber < 1) throw notFound();
    const result = await this.artifacts.listForRunNumber(ctx, projectId, runNumber);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  /** The verified session plus the path's project (BE-20); another project is a missing run. */
  private async projectContext(request: unknown, projectId: ProjectId): Promise<CallContext> {
    const ctx = await this.contexts.fromRequest(request);
    if (ctx.projectId !== projectId) throw notFound();
    return ctx;
  }
}
