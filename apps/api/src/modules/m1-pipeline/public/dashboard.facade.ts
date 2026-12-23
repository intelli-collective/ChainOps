// C-034 — M1 dashboard section (ADR-027 rule 6.1): the latest runs and the GitHub source status.
// Scope only: the caller (M5 dashboard) checks `project.view` once at the top (ADR-027 rule 6.2).
import { Injectable } from "@nestjs/common";
import type { CallContext, m1, ProjectId } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toRunSummary } from "../application/run-read.service.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { GitHubStatusFacade } from "./github-status.facade.js";

/** ADR-027 rule 6.1: "latest runs (≤ 5)". */
export const DASHBOARD_RUN_LIMIT = 5;

@Injectable()
export class PipelineDashboardFacade implements m1.PipelineDashboardProvider {
  constructor(
    private readonly db: DatabaseService,
    private readonly runs: RunsRepository,
    private readonly github: GitHubStatusFacade,
  ) {}

  /**
   * ASSUMPTION: "latest" means the highest run numbers, newest first. If the dashboard should
   * order by creation time instead, only the repository call below changes.
   */
  async getDashboardSummary(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<m1.PipelineDashboardSummary> {
    const rows = await this.db.withTransaction((tx) =>
      this.runs.listInTx(tx, projectId, DASHBOARD_RUN_LIMIT, null),
    );
    // A project without a connected repository has no source status (C-032 answers notFound).
    const source = await this.github.getProjectSourceStatus(ctx, projectId);
    return {
      latestRuns: rows.map(toRunSummary),
      source: source.ok ? source.value : null,
    };
  }
}
