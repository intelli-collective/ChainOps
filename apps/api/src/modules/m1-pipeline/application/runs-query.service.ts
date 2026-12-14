// Runs API reads (M1.4.F02, T-M1-022): the C-007 rows plus the caller's project.view check.
// HTTP only, so the worker never needs M5's permission service for M1's facade.
import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  m1,
  m5,
  type Page,
  type ProjectId,
  type Result,
  type StageName,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { ok } from "../../../platform/errors/result.js";
import { RunLogStore } from "../infra/logs/run-log-store.fs.js";
import { RunsRepository } from "../infra/runs.repository.js";
import {
  encodeRunCursor,
  notFound,
  type RunDetail,
  toRunSummary,
  toStageView,
} from "./run-read.service.js";

@Injectable()
export class RunsQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly runs: RunsRepository,
    private readonly logs: RunLogStore,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
  ) {}

  /** `GET /projects/{projectId}/runs`: newest first, `project.view` (Permission-Catalogue row 10). */
  async listRuns(
    ctx: CallContext,
    projectId: ProjectId,
    page: { readonly limit: number; readonly beforeRunNumber: number | null },
  ): Promise<Result<Page<m1.RunSummary>>> {
    if (!(await this.canView(ctx, projectId))) return notFound();
    // One extra row tells whether another page exists.
    const rows = await this.database.withTransaction((tx) =>
      this.runs.listInTx(tx, projectId, page.limit + 1, page.beforeRunNumber),
    );
    const items = rows.slice(0, page.limit);
    const last = items.at(-1);
    return ok({
      items: items.map(toRunSummary),
      nextCursor: rows.length > page.limit && last ? encodeRunCursor(last.runNumber) : null,
    });
  }

  /** `GET /projects/{projectId}/runs/{runNumber}` with its stages in pipeline order. */
  async getRun(
    ctx: CallContext,
    projectId: ProjectId,
    runNumber: number,
  ): Promise<Result<RunDetail>> {
    if (!(await this.canView(ctx, projectId))) return notFound();
    return this.database.withTransaction(async (tx) => {
      const run = await this.runs.findByNumberInTx(tx, projectId, runNumber);
      if (!run) return notFound();
      const stages = await this.runs.stagesInTx(tx, projectId, run.id);
      return ok({ ...toRunSummary(run), stages: stages.map(toStageView) });
    });
  }

  /**
   * The stored log of one stage, already masked and capped. A stage that has not finished, or was
   * skipped, has an empty log.
   */
  async getStageLog(
    ctx: CallContext,
    projectId: ProjectId,
    runNumber: number,
    stageName: StageName,
  ): Promise<Result<{ text: string; truncated: boolean }>> {
    if (!(await this.canView(ctx, projectId))) return notFound();
    const stage = await this.database.withTransaction(async (tx) => {
      const run = await this.runs.findByNumberInTx(tx, projectId, runNumber);
      if (!run) return null;
      const stages = await this.runs.stagesInTx(tx, projectId, run.id);
      return { row: stages.find((item) => item.name === stageName) };
    });
    if (!stage) return notFound();
    const key = stage.row?.logStorageKey;
    if (!key) return ok({ text: "", truncated: false });
    try {
      return ok({ text: await this.logs.read(key), truncated: stage.row?.isLogTruncated ?? false });
    } catch (error) {
      // The problem filter logs the cause once (LOG-07).
      throw new UnavailableError("storage", { cause: error });
    }
  }

  /**
   * Every denial is 404, so another tenant's project looks the same as a missing one
   * (API-06; project.view denies only with NOT_PROJECT_MEMBER or PROJECT_NOT_FOUND).
   */
  private async canView(ctx: CallContext, projectId: ProjectId): Promise<boolean> {
    const decision = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    return decision.allowed;
  }
}
