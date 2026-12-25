import { Injectable } from "@nestjs/common";
import type {
  ExecuteRunPayload,
  RunOutcome,
  RunTrigger,
  StageName,
  UserId,
} from "@chainops/contracts";
import { and, eq, isNull, ne } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { STAGE_ORDER } from "../domain/run-status.js";
import { pipelineRuns } from "./tables/pipeline-runs.table.js";
import { pipelineStages } from "./tables/pipeline-stages.table.js";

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
}
