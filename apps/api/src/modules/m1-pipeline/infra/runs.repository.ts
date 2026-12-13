// Run, stage and artifact reads for C-007 and the runs API (T-M1-022). Every query is scoped by
// project ID in the WHERE clause, never checked afterwards (API-05, ADR-007 rule 4).
import type { CallContext, ProjectId, RunId } from "@chainops/contracts";
import { Injectable } from "@nestjs/common";
import { and, asc, count, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { nextRunNumberInTx } from "./run-number.repository.js";
import { artifacts } from "./tables/artifacts.table.js";
import { githubInstallations } from "./tables/github-installations.table.js";
import { pipelineRuns } from "./tables/pipeline-runs.table.js";
import { pipelineStages } from "./tables/pipeline-stages.table.js";
import { repositories } from "./tables/repositories.table.js";

export type RunRow = typeof pipelineRuns.$inferSelect;
export type StageRow = typeof pipelineStages.$inferSelect;
export type ArtifactRow = typeof artifacts.$inferSelect;

@Injectable()
export class RunsRepository {
  async countOrgRunsTodayInTx(tx: Tx, ctx: CallContext): Promise<number> {
    // Read the count after acquiring the org lock so simultaneous pushes cannot overshoot.
    const lockKey = `chainops.pipeline.run-quota:${ctx.organizationId}`;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);
    const [row] = await tx
      .select({ total: count() })
      .from(pipelineRuns)
      .innerJoin(repositories, eq(pipelineRuns.projectId, repositories.projectId))
      .innerJoin(githubInstallations, eq(repositories.installationId, githubInstallations.id))
      .where(
        and(
          eq(githubInstallations.organizationId, ctx.organizationId),
          // ASSUMPTION: quota resets at UTC midnight. Change the boundary if configured.
          gte(pipelineRuns.createdAt, sql`date_trunc('day', now(), 'UTC')`),
        ),
      );
    return row?.total ?? 0;
  }

  async insertPushInTx(
    tx: Tx,
    ctx: CallContext & { readonly projectId: ProjectId },
    input: Pick<
      RunRow,
      "branch" | "commitSha" | "configVersionId" | "githubPusherLogin" | "triggeredByUserId"
    >,
  ): Promise<RunId | undefined> {
    return (await this.insertQueuedInTx(tx, ctx, { ...input, trigger: "push" }))?.id;
  }

  /** A run a person starts. `commitSha` stays null until checkout resolves it (ADR-024 rule 6.3). */
  insertManualInTx(
    tx: Tx,
    ctx: CallContext & { readonly projectId: ProjectId },
    input: Pick<RunRow, "branch" | "configVersionId" | "triggeredByUserId">,
  ): Promise<Pick<RunRow, "id" | "runNumber"> | undefined> {
    return this.insertQueuedInTx(tx, ctx, { ...input, trigger: "manual" });
  }

  private async insertQueuedInTx(
    tx: Tx,
    ctx: CallContext & { readonly projectId: ProjectId },
    input: Pick<RunRow, "branch" | "configVersionId" | "triggeredByUserId" | "trigger"> &
      Partial<Pick<RunRow, "commitSha" | "githubPusherLogin">>,
  ): Promise<Pick<RunRow, "id" | "runNumber"> | undefined> {
    const runNumber = await nextRunNumberInTx(tx, ctx);
    const [row] = await tx
      .insert(pipelineRuns)
      .values({
        ...input,
        projectId: ctx.projectId,
        correlationId: ctx.correlationId,
        runNumber,
        status: "queued",
      })
      .returning({ id: pipelineRuns.id, runNumber: pipelineRuns.runNumber });
    return row;
  }

  findByIdsInTx(tx: Tx, projectId: ProjectId, runIds: ReadonlyArray<RunId>): Promise<RunRow[]> {
    if (runIds.length === 0) return Promise.resolve([]);
    return tx
      .select()
      .from(pipelineRuns)
      .where(and(eq(pipelineRuns.projectId, projectId), inArray(pipelineRuns.id, [...runIds])));
  }

  async findByNumberInTx(tx: Tx, projectId: ProjectId, runNumber: number): Promise<RunRow | null> {
    const [run] = await tx
      .select()
      .from(pipelineRuns)
      .where(and(eq(pipelineRuns.projectId, projectId), eq(pipelineRuns.runNumber, runNumber)))
      .limit(1);
    return run ?? null;
  }

  /** Newest first; `beforeRunNumber` is the cursor (the last run number of the previous page). */
  listInTx(
    tx: Tx,
    projectId: ProjectId,
    limit: number,
    beforeRunNumber: number | null,
  ): Promise<RunRow[]> {
    return tx
      .select()
      .from(pipelineRuns)
      .where(
        and(
          eq(pipelineRuns.projectId, projectId),
          beforeRunNumber === null ? undefined : lt(pipelineRuns.runNumber, beforeRunNumber),
        ),
      )
      .orderBy(desc(pipelineRuns.runNumber))
      .limit(limit);
  }

  stagesInTx(tx: Tx, projectId: ProjectId, runId: RunId): Promise<StageRow[]> {
    return tx
      .select()
      .from(pipelineStages)
      .where(and(eq(pipelineStages.projectId, projectId), eq(pipelineStages.runId, runId)))
      .orderBy(asc(pipelineStages.position));
  }

  artifactsInTx(tx: Tx, projectId: ProjectId, runId: RunId): Promise<ArtifactRow[]> {
    return tx
      .select()
      .from(artifacts)
      .where(and(eq(artifacts.projectId, projectId), eq(artifacts.runId, runId)))
      .orderBy(asc(artifacts.sourceFile), asc(artifacts.contractName));
  }
}
