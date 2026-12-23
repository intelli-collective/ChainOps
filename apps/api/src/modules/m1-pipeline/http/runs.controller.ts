// GET /api/v1/projects/{projectId}/runs and GET /api/v1/projects/{projectId}/runs/{runNumber}
// (M1.4.F02, C-007, T-M1-022), and .../{runNumber}/log for one stage's log (#196). Read-only, so an archived project still answers (ADR-024).
import {
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { ApiResponse } from "@nestjs/swagger";
import { type CallContext, m1, m5, type Page, type ProjectId } from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { CancelRunService } from "../application/cancel-run.service.js";
import { decodeRunCursor, type RunDetail } from "../application/run-read.service.js";
import { RunsQueryService } from "../application/runs-query.service.js";
import {
  type ListRunsQuery,
  listRunsQuery,
  type RunLogQuery,
  runLogQuery,
  runLogResponse,
} from "./runs.schema.js";

/** 404 for a missing run, another project's run, or a project the caller may not read (API-06). */
const runNotFound = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Run not found." });

@Controller("projects/:projectId/runs")
export class RunsController {
  constructor(
    private readonly runs: RunsQueryService,
    private readonly cancel: CancelRunService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("project.view")
  @Get()
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: listRunsQuery }) query: ListRunsQuery,
    @Req() request: unknown,
  ): Promise<Page<m1.RunSummary>> {
    const ctx = await this.projectContext(request, projectId);
    let beforeRunNumber: number | null = null;
    if (query.cursor !== undefined) {
      beforeRunNumber = decodeRunCursor(query.cursor);
      if (beforeRunNumber === null) {
        throw new ValidationFailedError([
          { path: "cursor", code: "PLATFORM_VALIDATION_FAILED", message: "Invalid cursor." },
        ]);
      }
    }
    const result = await this.runs.listRuns(ctx, projectId, {
      limit: query.limit,
      beforeRunNumber,
    });
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("project.view")
  @Get(":runNumber")
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("runNumber", ParseIntPipe) runNumber: number,
    @Req() request: unknown,
  ): Promise<RunDetail> {
    const ctx = await this.projectContext(request, projectId);
    if (runNumber < 1) throw runNotFound();
    const result = await this.runs.getRun(ctx, projectId, runNumber);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("project.view")
  @Get(":runNumber/log")
  @ApiResponse({ status: 200, standardSchema: runLogResponse })
  async log(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("runNumber", ParseIntPipe) runNumber: number,
    @Query({ schema: runLogQuery }) query: RunLogQuery,
    @Req() request: unknown,
  ): Promise<{ text: string; truncated: boolean }> {
    const ctx = await this.projectContext(request, projectId);
    if (runNumber < 1) throw runNotFound();
    const result = await this.runs.getStageLog(ctx, projectId, runNumber, query.stage);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  /** `POST .../{runNumber}/cancel` (#241). Returns the run as it stands right after cancelling. */
  @Requires("run.cancel")
  @Post(":runNumber/cancel")
  @HttpCode(200)
  async cancelRun(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("runNumber", ParseIntPipe) runNumber: number,
    @Req() request: unknown,
  ): Promise<RunDetail> {
    const ctx = await this.projectContext(request, projectId);
    if (runNumber < 1) throw runNotFound();
    const result = await this.cancel.cancelRun(ctx, projectId, runNumber);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  /**
   * The verified session plus the path's project (BE-20). A context for another project is
   * answered like a missing run (API-06).
   */
  private async projectContext(request: unknown, projectId: ProjectId): Promise<CallContext> {
    const ctx = await this.contexts.fromRequest(request);
    if (ctx.projectId !== projectId) {
      throw runNotFound();
    }
    return ctx;
  }
}
