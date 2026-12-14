// GET /api/v1/projects/{projectId}/artifacts and .../{artifactId} (M1.5.F02, F-03b).
// Read-only, so an archived project still answers (ADR-024).
import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import { type ArtifactId, type CallContext, m5, type ProjectId } from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type ArtifactSummary,
  ArtifactsQueryService,
  decodeArtifactCursor,
  type ProjectArtifacts,
} from "../application/artifacts-query.service.js";
import { type ListArtifactsQuery, listArtifactsQuery } from "./artifacts.schema.js";

@Controller("projects/:projectId/artifacts")
export class ProjectArtifactsController {
  constructor(
    private readonly artifacts: ArtifactsQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("project.view")
  @Get()
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: listArtifactsQuery }) query: ListArtifactsQuery,
    @Req() request: unknown,
  ): Promise<ProjectArtifacts> {
    const ctx = await this.projectContext(request, projectId);
    let after = null;
    if (query.cursor !== undefined) {
      after = decodeArtifactCursor(query.cursor);
      if (after === null) {
        throw new ValidationFailedError([
          { path: "cursor", code: "PLATFORM_VALIDATION_FAILED", message: "Invalid cursor." },
        ]);
      }
    }
    const result = await this.artifacts.listForProject(ctx, projectId, {
      limit: query.limit,
      after,
      kind: query.kind,
      runNumber: query.runNumber,
      search: query.q,
    });
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("project.view")
  @Get(":artifactId")
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("artifactId", new ParseUUIDPipe({ version: "7" })) artifactId: ArtifactId,
    @Req() request: unknown,
  ): Promise<ArtifactSummary> {
    const ctx = await this.projectContext(request, projectId);
    const result = await this.artifacts.getArtifact(ctx, projectId, artifactId);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  /** The verified session plus the path's project (BE-20); another project is a missing one. */
  private async projectContext(request: unknown, projectId: ProjectId): Promise<CallContext> {
    const ctx = await this.contexts.fromRequest(request);
    if (ctx.projectId !== projectId) {
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Artifact not found.",
      });
    }
    return ctx;
  }
}
