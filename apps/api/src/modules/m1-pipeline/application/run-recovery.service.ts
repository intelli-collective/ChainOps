// Ends a run whose worker is gone (ADR-026 rule 8). A run is never resumed: it gets Execution error
// unless its outcome was already decided. The handlers that call this check permission first.
import { Injectable, Logger } from "@nestjs/common";
import type { CallContext, ExecuteRunPayload, RunStatus } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { RunDockerClient } from "../infra/docker/run-docker.client.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { RunFinalizeService } from "./run-finalize.service.js";

type RunKey = Pick<ExecuteRunPayload, "projectId" | "runId">;

/** `code` is the stored outcome reason (Shared-Enums SM-1); `summary` is the stage's own text. */
const INTERRUPTED = { code: "worker_interrupted", summary: "Worker interrupted" } as const;

@Injectable()
export class RunRecoveryService {
  private readonly logger = new Logger(RunRecoveryService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly execution: RunExecutionRepository,
    private readonly finalize: RunFinalizeService,
    private readonly docker: RunDockerClient,
  ) {}

  /**
   * Returns the status the run had, undefined when it is not in this project. Only a Running run
   * changes. If this stops half-way the run is still Running, and the next call completes it.
   */
  async recover(ctx: CallContext, run: RunKey): Promise<RunStatus | undefined> {
    const found = await this.database.withTransaction(async (tx) => {
      const result = await this.execution.interruptInTx(tx, run, INTERRUPTED);
      if (result.status === "running" && result.decided !== null) {
        // The sweeper's context covers an organization; the handoff needs the run's project.
        const projectCtx = { ...ctx, projectId: run.projectId };
        await this.finalize.finalizeInTx(tx, projectCtx, run, result.decided, null);
      }
      return result;
    });
    if (found.status !== "running") return found.status;

    const isRemoved = await this.removeLeftovers(run.runId);
    await this.database.withTransaction((tx) =>
      this.execution.finishInterruptedInTx(tx, run, isRemoved),
    );
    this.logger.warn({ event: "run.recovered", runId: run.runId, decided: found.decided });
    return found.status;
  }

  /** Never throws: a failed Cleanup does not change the run, and the sweeper tries again. */
  private async removeLeftovers(runId: string): Promise<boolean> {
    try {
      await this.docker.removeLeftovers(runId);
      return true;
    } catch (err) {
      this.logger.warn({ event: "run.leftovers_not_removed", runId, err });
      return false;
    }
  }
}
