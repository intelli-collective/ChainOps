import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import {
  m1,
  m5,
  type ExecuteRunPayload,
  type RunOutcome,
  type StageName,
  type CallContext,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { NonRetryableJobError, PlatformError } from "../../../platform/errors/platform.error.js";
import {
  StageRunnerService,
  type RunStages,
  type StageResult,
} from "../application/stage-runner.service.js";
import { STAGE_ORDER } from "../domain/run-status.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { FinalizeRunService } from "../application/finalize-run.service.js";
import { stageOutcome } from "../domain/outcome.js";

@Injectable()
export class ExecuteRunHandler implements OnModuleInit {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly database: DatabaseService,
    private readonly execution: RunExecutionRepository,
    private readonly runner: StageRunnerService,
    private readonly finalizer: FinalizeRunService,
  ) {}

  onModuleInit(): void {
    this.queue.register("m1.execute-run", (job) => this.execute(job.data));
  }

  async execute(payload: ExecuteRunPayload): Promise<void> {
    // The archive transaction owns cancellation and its audit. A refused job never
    // claims the run or writes stage rows (ADR-024 r2.1, ADR-020 r6.3).
    const ctx = await this.permissions.forJob(payload, "system.run.execute");

    const claimed = await this.database.withTransaction((tx) =>
      this.execution.claimInTx(tx, payload),
    );
    if (!claimed) return;

    const stages = this.runner.forRun(ctx, payload.runId);
    let cleanupAttempted = false;
    try {
      for (const name of STAGE_ORDER) {
        if (name === "cleanup") break;
        const result = await this.runStage(ctx, payload, stages, name, null);
        if (result === null) return;
        if (result !== undefined) {
          await this.runStage(ctx, payload, stages, "cleanup", result, () => {
            cleanupAttempted = true;
          });
          return;
        }
      }
    } catch (error) {
      // An interrupted Running run is reconciled by the recovery ticket. A retry must
      // never re-execute a stage after the claim committed.
      throw new NonRetryableJobError(
        error instanceof PlatformError ? error.code : "PLATFORM_UNAVAILABLE",
        "Run interrupted after claim",
        { cause: error },
      );
    } finally {
      // A failed outcome transaction still releases this run's external resources.
      // Recovery owns persisted finalization; cleanup cannot replace the original error.
      if (!cleanupAttempted) await stages.run("cleanup").catch(() => undefined);
    }
  }

  private async runStage(
    ctx: CallContext,
    payload: ExecuteRunPayload,
    stages: RunStages,
    name: StageName,
    expected: RunOutcome | null,
    onExternalStart?: () => void,
  ): Promise<RunOutcome | null | undefined> {
    const startedAt = await this.database.withTransaction((tx) =>
      this.execution.startStageInTx(tx, payload, name, expected),
    );
    if (!startedAt) return null;

    // External stage work happens outside the transaction. Store a bounded summary only.
    onExternalStart?.();
    const result = await stages.run(name).catch((): StageResult => ({
      status: "failed",
      summary: "Stage unavailable",
      outcome: "execution_error",
    }));
    const outcome = stageOutcome({ ...result, name });
    const saved = await this.database.withTransaction((tx) =>
      this.execution.completeStageInTx(
        tx,
        payload,
        { ...result, name, startedAt },
        expected,
        outcome,
        (run) => this.finalizer.inTx(tx, ctx, run, outcome!, result.policyEvaluationId ?? null),
      ),
    );
    return saved ? outcome : null;
  }
}
