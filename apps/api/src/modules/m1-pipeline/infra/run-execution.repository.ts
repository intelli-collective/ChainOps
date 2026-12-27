import { Injectable } from "@nestjs/common";
import type {
  ExecuteRunPayload,
  OrganizationId,
  ProjectId,
  RunId,
  RunOutcome,
  RunStatus,
  RunTrigger,
  StageName,
  UserId,
} from "@chainops/contracts";
import { and, asc, eq, inArray, isNull, lt, ne } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { STAGE_ORDER } from "../domain/run-status.js";
import { githubInstallations } from "./tables/github-installations.table.js";
import { pipelineRuns } from "./tables/pipeline-runs.table.js";
import { pipelineStages } from "./tables/pipeline-stages.table.js";
import { repositories } from "./tables/repositories.table.js";

type RunKey = Pick<ExecuteRunPayload, "projectId" | "runId">;

const runScope = ({ projectId, runId }: RunKey) =>
  and(eq(pipelineRuns.projectId, projectId), eq(pipelineRuns.id, runId));

const stageScope = ({ projectId, runId }: RunKey) =>
  and(eq(pipelineStages.projectId, projectId), eq(pipelineStages.runId, runId));

export interface FinalizeFacts {
  readonly runNumber: number;
  readonly branch: string;
  readonly triggeredByUserId: UserId | null;
  readonly commitSha: string | null;
  readonly trigger: RunTrigger;
}

export type InterruptedRun =
  | { readonly status: Exclude<RunStatus, "running"> | undefined }
  | {
      readonly status: "running";
      /** Set only when this call decided the outcome, so the caller hands the run on once. */
      readonly decided: Extract<RunOutcome, "cancelled" | "execution_error"> | null;
    };

@Injectable()
export class RunExecutionRepository {
  async claimInTx(tx: Tx, run: RunKey): Promise<boolean> {
    const now = new Date();
    const [claimed] = await tx
      .update(pipelineRuns)
      .set({ status: "running", startedAt: now, updatedAt: now })
      .where(and(runScope(run), eq(pipelineRuns.status, "queued"), isNull(pipelineRuns.outcome)))
      .returning({ id: pipelineRuns.id });
    if (!claimed) return false;
    await this.ensureStagesInTx(tx, run);
    return true;
  }

  /** Sets the commit of a run that had none. A recorded commit never changes. */
  async recordCommitInTx(tx: Tx, run: RunKey, commitSha: string): Promise<void> {
    await tx
      .update(pipelineRuns)
      .set({ commitSha, updatedAt: new Date() })
      .where(and(runScope(run), isNull(pipelineRuns.commitSha)));
  }

  /** The run's own facts for the approval handoff and the failure notice (C-010). */
  async findFinalizeFactsInTx(tx: Tx, run: RunKey): Promise<FinalizeFacts | undefined> {
    const [row] = await tx
      .select({
        runNumber: pipelineRuns.runNumber,
        branch: pipelineRuns.branch,
        triggeredByUserId: pipelineRuns.triggeredByUserId,
        commitSha: pipelineRuns.commitSha,
        trigger: pipelineRuns.trigger,
      })
      .from(pipelineRuns)
      .where(runScope(run));
    return row;
  }

  private async ensureStagesInTx(tx: Tx, { projectId, runId }: RunKey): Promise<void> {
    await tx
      .insert(pipelineStages)
      .values(STAGE_ORDER.map((name, index) => ({ projectId, runId, name, position: index + 1 })))
      .onConflictDoNothing({ target: [pipelineStages.runId, pipelineStages.name] });
  }

  private async skipPendingInTx(tx: Tx, run: RunKey, now: Date): Promise<void> {
    await tx
      .update(pipelineStages)
      .set({ status: "skipped", finishedAt: now, updatedAt: now })
      .where(
        and(
          stageScope(run),
          ne(pipelineStages.name, "cleanup"),
          eq(pipelineStages.status, "pending"),
        ),
      );
  }

  // Lock the run before any stage write, so a competing outcome or finalization cannot
  // commit between the run-state check and saving the stage.
  private async isCurrentInTx(tx: Tx, run: RunKey, expected: RunOutcome | null): Promise<boolean> {
    const [row] = await tx
      .select({ outcome: pipelineRuns.outcome })
      .from(pipelineRuns)
      .where(and(runScope(run), eq(pipelineRuns.status, "running")))
      .for("update");
    return row !== undefined && row.outcome === expected;
  }

  async startStageInTx(
    tx: Tx,
    run: RunKey,
    name: StageName,
    expected: RunOutcome | null,
  ): Promise<Date | null> {
    if (!(await this.isCurrentInTx(tx, run, expected))) return null;
    const now = new Date();
    const [started] = await tx
      .update(pipelineStages)
      .set({ status: "running", startedAt: now, updatedAt: now })
      .where(
        and(stageScope(run), eq(pipelineStages.name, name), eq(pipelineStages.status, "pending")),
      )
      .returning({ id: pipelineStages.id });
    return started ? now : null;
  }

  /**
   * Loop-top check between stages (ADR-026 r1.5): a pending cancel wins over starting the
   * next stage. Writes outcome='cancelled' and skips remaining pending stages in the same
   * transaction as completeStageInTx would, so the caller still owes the Cleanup stage + finalize.
   */
  async cancelIfRequestedInTx(tx: Tx, run: RunKey): Promise<"continue" | "cancelled" | "finished"> {
    const now = new Date();
    const [row] = await tx
      .select({ outcome: pipelineRuns.outcome, cancelRequestedAt: pipelineRuns.cancelRequestedAt })
      .from(pipelineRuns)
      .where(and(runScope(run), eq(pipelineRuns.status, "running")))
      .for("update");
    if (!row || row.outcome !== null) return "finished";
    if (row.cancelRequestedAt === null) return "continue";
    await tx
      .update(pipelineRuns)
      .set({ outcome: "cancelled", outcomeAt: now, outcomeReason: "Cancelled", updatedAt: now })
      .where(runScope(run));
    await this.skipPendingInTx(tx, run, now);
    return "cancelled";
  }

  /** Classifies an in-flight stage failure that may have been caused by m1.cancel-run killing the container. */
  async isCancelRequestedInTx(tx: Tx, run: RunKey): Promise<boolean> {
    const [row] = await tx
      .select({ cancelRequestedAt: pipelineRuns.cancelRequestedAt })
      .from(pipelineRuns)
      .where(runScope(run));
    return row !== undefined && row.cancelRequestedAt !== null;
  }

  async completeStageInTx(
    tx: Tx,
    run: RunKey,
    stage: {
      name: StageName;
      status: "passed" | "failed" | "cancelled";
      startedAt: Date;
      summary?: string;
      logStorageKey?: string;
      isLogTruncated?: boolean;
    },
    expected: RunOutcome | null,
    outcome?: RunOutcome,
  ): Promise<boolean> {
    if (!(await this.isCurrentInTx(tx, run, expected))) return false;
    const now = new Date();
    const [updated] = await tx
      .update(pipelineStages)
      .set({
        status: stage.status,
        summary: stage.summary,
        logStorageKey: stage.logStorageKey,
        isLogTruncated: stage.isLogTruncated,
        finishedAt: now,
        updatedAt: now,
        durationMs: Math.max(0, now.getTime() - stage.startedAt.getTime()),
      })
      .where(
        and(
          stageScope(run),
          eq(pipelineStages.name, stage.name),
          eq(pipelineStages.status, "running"),
        ),
      )
      .returning({ id: pipelineStages.id });
    if (!updated) return false;
    if (outcome !== undefined) {
      // The locked row was checked for a null outcome. #174 adds the approval handoff
      // and failure notification to this transaction.
      await tx
        .update(pipelineRuns)
        .set({ outcome, outcomeAt: now, outcomeReason: stage.summary, updatedAt: now })
        .where(runScope(run));
      if (outcome !== "passed") await this.skipPendingInTx(tx, run, now);
    }
    if (stage.name === "cleanup") {
      await tx
        .update(pipelineRuns)
        .set({ status: "finished", finishedAt: now, updatedAt: now })
        .where(runScope(run));
    }
    return true;
  }

  /**
   * First half of ending a run whose worker is gone (ADR-026 r8.1). Writes the outcome only when
   * none is recorded, and marks Cleanup as running. Locks the run, so a late result of the old
   * worker is dropped by `isCurrentInTx`. Safe to repeat until the run is finished.
   */
  async interruptInTx(
    tx: Tx,
    run: RunKey,
    reason: { readonly code: string; readonly summary: string },
  ): Promise<InterruptedRun> {
    const [row] = await tx
      .select({
        status: pipelineRuns.status,
        outcome: pipelineRuns.outcome,
        cancelRequestedAt: pipelineRuns.cancelRequestedAt,
      })
      .from(pipelineRuns)
      .where(runScope(run))
      .for("update");
    if (row?.status !== "running") return { status: row?.status };

    const now = new Date();
    let decided: Extract<InterruptedRun, { status: "running" }>["decided"] = null;
    if (row.outcome === null) {
      const cancelled = row.cancelRequestedAt !== null;
      decided = cancelled ? "cancelled" : "execution_error";
      await tx
        .update(pipelineRuns)
        .set({
          outcome: decided,
          outcomeAt: now,
          outcomeReason: cancelled ? "Cancelled" : reason.code,
          updatedAt: now,
        })
        .where(runScope(run));
      const [stage] = await tx
        .select({ id: pipelineStages.id, startedAt: pipelineStages.startedAt })
        .from(pipelineStages)
        .where(and(stageScope(run), eq(pipelineStages.status, "running")));
      if (stage) {
        await tx
          .update(pipelineStages)
          .set({
            status: cancelled ? "cancelled" : "failed",
            summary: reason.summary,
            finishedAt: now,
            updatedAt: now,
            durationMs: stage.startedAt
              ? Math.max(0, now.getTime() - stage.startedAt.getTime())
              : null,
          })
          .where(eq(pipelineStages.id, stage.id));
      }
      await this.skipPendingInTx(tx, run, now);
    }
    await tx
      .update(pipelineStages)
      .set({ status: "running", startedAt: now, updatedAt: now })
      .where(
        and(
          stageScope(run),
          eq(pipelineStages.name, "cleanup"),
          eq(pipelineStages.status, "pending"),
        ),
      );
    return { status: "running", decided };
  }

  /** Second half: records the Cleanup attempt and finishes the run. False when it already ended. */
  async finishInterruptedInTx(tx: Tx, run: RunKey, isRemoved: boolean): Promise<boolean> {
    const now = new Date();
    const [row] = await tx
      .select({ outcome: pipelineRuns.outcome })
      .from(pipelineRuns)
      .where(and(runScope(run), eq(pipelineRuns.status, "running")))
      .for("update");
    if (!row || row.outcome === null) return false;
    await tx
      .update(pipelineStages)
      .set({
        status: isRemoved ? "passed" : "failed",
        summary: isRemoved ? null : "Cleanup failed",
        finishedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          stageScope(run),
          eq(pipelineStages.name, "cleanup"),
          eq(pipelineStages.status, "running"),
        ),
      );
    await tx
      .update(pipelineRuns)
      .set({ status: "finished", finishedAt: now, updatedAt: now })
      .where(runScope(run));
    return true;
  }

  /**
   * Runs of one organization that are still Running and started before `startedBefore`, oldest
   * first. A disconnected repository still counts: its run must end too (FR-M1-046).
   */
  async findRunningStartedBeforeInTx(
    tx: Tx,
    organizationId: OrganizationId,
    startedBefore: Date,
  ): Promise<{ projectId: ProjectId; runId: RunId }[]> {
    return tx
      .select({ projectId: pipelineRuns.projectId, runId: pipelineRuns.id })
      .from(pipelineRuns)
      .innerJoin(repositories, eq(repositories.projectId, pipelineRuns.projectId))
      .innerJoin(githubInstallations, eq(githubInstallations.id, repositories.installationId))
      .where(
        and(
          eq(githubInstallations.organizationId, organizationId),
          eq(pipelineRuns.status, "running"),
          lt(pipelineRuns.startedAt, startedBefore),
        ),
      )
      .orderBy(asc(pipelineRuns.startedAt));
  }

  /**
   * Every organization that can have runs. Not organization-scoped on purpose: the sweeper needs
   * one payload per organization (C-006). IDs only; never expose it through a route.
   */
  async listOrganizationIdsInTx(tx: Tx): Promise<OrganizationId[]> {
    const rows = await tx
      .selectDistinct({ id: githubInstallations.organizationId })
      .from(githubInstallations);
    return rows.map(({ id }) => id);
  }

  /**
   * Status by run ID across projects, for the sweeper only: run containers belong to the install,
   * not to an organization, and carry nothing but the run ID.
   */
  async findStatusesInTx(
    tx: Tx,
    runIds: ReadonlyArray<string>,
  ): Promise<ReadonlyMap<string, RunStatus>> {
    if (runIds.length === 0) return new Map();
    const rows = await tx
      .select({ id: pipelineRuns.id, status: pipelineRuns.status })
      .from(pipelineRuns)
      .where(inArray(pipelineRuns.id, runIds as RunId[]));
    return new Map(rows.map(({ id, status }) => [id, status]));
  }
}
