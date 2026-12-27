import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  m1,
  m5,
  type CallContext,
  type ExecuteRunPayload,
  type RunOutcome,
  type StageName,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { NonRetryableJobError, PlatformError } from "../../../platform/errors/platform.error.js";
import {
  StageRunnerService,
  type RunStages,
  type StageResult,
} from "../application/stage-runner.service.js";
import { STAGE_ORDER } from "../domain/run-status.js";
import { StageLog } from "../domain/stage-log.js";
import { RunFinalizeService } from "../application/run-finalize.service.js";
import { RunRecoveryService } from "../application/run-recovery.service.js";
import { RunLogStore } from "../infra/logs/run-log-store.fs.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";

type ExecuteRunJob = Pick<m1.JobContext<"m1.execute-run">, "data" | "retryCount">;

@Injectable()
export class ExecuteRunHandler implements OnModuleInit {
  private readonly logger = new Logger(ExecuteRunHandler.name);

  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly database: DatabaseService,
    private readonly execution: RunExecutionRepository,
    private readonly runner: StageRunnerService,
    private readonly finalize: RunFinalizeService,
    private readonly logs: RunLogStore,
    private readonly config: ConfigService,
    private readonly recovery: RunRecoveryService,
  ) {}

  onModuleInit(): void {
    this.queue.register("m1.execute-run", (job) => this.execute(job));
    this.queue.onDeadLetter("m1.execute-run", (job) => this.recover(job.data));
  }

  /** The job failed for good: a run it had started must not stay Running (FR-M1-046). */
  async recover(payload: ExecuteRunPayload): Promise<void> {
    const ctx = await this.permissions.forJob(payload, "system.run.execute");
    if ((await this.recovery.recover(ctx, payload)) === "queued") {
      // OPEN (M1, Jobs-and-Events `m1.execute-run`): a run that never started is not ended here.
      // Failing keeps the dead letter visible (JOB-13).
      throw new NonRetryableJobError("PLATFORM_UNAVAILABLE", "Run never started");
    }
  }

  async execute({ data: payload, retryCount }: ExecuteRunJob): Promise<void> {
    // The archive transaction owns cancellation and its audit. A refused job never
    // claims the run or writes stage rows (ADR-024 r2.1, ADR-020 r6.3).
    const ctx = await this.permissions.forJob(payload, "system.run.execute");

    const claimed = await this.database.withTransaction((tx) =>
      this.execution.claimInTx(tx, payload),
    );
    if (!claimed) {
      // The queue retries a started job only after its worker stopped responding, so the run lost
      // its worker (ADR-026 r8.1). A plain duplicate has retryCount 0 and changes nothing.
      if (retryCount > 0) await this.recovery.recover(ctx, payload);
      return;
    }

    const stages = this.runner.forRun(ctx, payload.runId);
    try {
      const budget = { left: this.logLimit("CHAINOPS_RUN_LOG_TOTAL_MAX_MB") };
      for (const name of STAGE_ORDER) {
        if (name === "cleanup") break;
        // ADR-026 r1.5: a cancel requested between stages wins over starting the next one.
        const cancel = await this.database.withTransaction(async (tx) => {
          const outcome = await this.execution.cancelIfRequestedInTx(tx, payload);
          if (outcome === "cancelled") {
            await this.finalize.finalizeInTx(tx, ctx, payload, "cancelled", null);
          }
          return outcome;
        });
        if (cancel === "finished") return;
        if (cancel === "cancelled") {
          await this.runStage(ctx, payload, stages, budget, "cleanup", "cancelled");
          return;
        }
        const result = await this.runStage(ctx, payload, stages, budget, name, null);
        if (result === null) return;
        if (result !== undefined) {
          await this.runStage(ctx, payload, stages, budget, "cleanup", result);
          return;
        }
      }
    } catch (error) {
      // The dead letter ends the interrupted run (`recover`). A retry must never re-execute
      // a stage after the claim committed.
      throw new NonRetryableJobError(
        error instanceof PlatformError ? error.code : "PLATFORM_UNAVAILABLE",
        "Run interrupted after claim",
        { cause: error },
      );
    } finally {
      // Also after a cancel or an error, where the Cleanup stage did not run.
      await stages.dispose();
    }
  }

  private async runStage(
    ctx: CallContext,
    payload: ExecuteRunPayload,
    stages: RunStages,
    budget: { left: number },
    name: StageName,
    expected: RunOutcome | null,
  ): Promise<RunOutcome | null | undefined> {
    const startedAt = await this.database.withTransaction((tx) =>
      this.execution.startStageInTx(tx, payload, name, expected),
    );
    if (!startedAt) return null;

    // External stage work happens outside the transaction. Store a bounded summary only.
    const log = new StageLog(Math.min(this.logLimit("CHAINOPS_RUN_LOG_STAGE_MAX_MB"), budget.left));
    const result = await stages.run(name, log).catch((): StageResult => {
      log.writeLine("Stage unavailable");
      return { status: "failed", summary: "Stage unavailable" };
    });
    const stored = await this.storeLog(payload, name, log, budget);
    // m1.cancel-run kills the stage's container; that in-flight failure must read as
    // "cancelled", not "execution_error" (ADR-026 r1.5).
    const wasCancelRequested =
      name !== "cleanup" && result.status === "failed"
        ? await this.database.withTransaction((tx) =>
            this.execution.isCancelRequestedInTx(tx, payload),
          )
        : false;
    const stageStatus = wasCancelRequested ? ("cancelled" as const) : result.status;
    const outcome =
      name === "cleanup"
        ? undefined
        : wasCancelRequested
          ? "cancelled"
          : (result.outcome ??
            (result.status === "failed" || name === "policy" ? "execution_error" : undefined));
    const saved = await this.database.withTransaction(async (tx) => {
      const done = await this.execution.completeStageInTx(
        tx,
        payload,
        { ...result, ...stored, name, startedAt, status: stageStatus },
        expected,
        outcome,
      );
      // Only the transaction that wrote the outcome hands the run on, and only once.
      if (done && outcome !== undefined) {
        await this.finalize.finalizeInTx(
          tx,
          ctx,
          payload,
          outcome,
          result.policyEvaluationId ?? null,
        );
      }
      return done;
    });
    if (!saved) await this.removeUnusedLog(payload, name, stored.logStorageKey);
    return saved ? outcome : null;
  }

  /** The file is written before the stage row points at it. */
  private async storeLog(
    payload: ExecuteRunPayload,
    name: StageName,
    log: StageLog,
    budget: { left: number },
  ): Promise<{ logStorageKey?: string; isLogTruncated: boolean }> {
    const { text, truncated } = log.finish();
    budget.left = Math.max(0, budget.left - Buffer.byteLength(text));
    try {
      const logStorageKey = await this.logs.write(payload.projectId, payload.runId, name, text);
      return { logStorageKey, isLogTruncated: truncated };
    } catch (err) {
      // ASSUMPTION: a log that cannot be stored does not change the run's result.
      this.logger.error({ event: "run.log_not_stored", runId: payload.runId, stage: name, err });
      return { isLogTruncated: truncated };
    }
  }

  /** The run ended elsewhere while the stage ran, so the stage row never got the key. */
  private async removeUnusedLog(
    payload: ExecuteRunPayload,
    name: StageName,
    key: string | undefined,
  ): Promise<void> {
    if (!key) return;
    try {
      await this.logs.remove(key);
    } catch (err) {
      this.logger.warn({ event: "run.log_not_removed", runId: payload.runId, stage: name, err });
    }
  }

  private logLimit(key: "CHAINOPS_RUN_LOG_STAGE_MAX_MB" | "CHAINOPS_RUN_LOG_TOTAL_MAX_MB"): number {
    return this.config.getOrThrow<number>(key) * 1024 * 1024;
  }
}
