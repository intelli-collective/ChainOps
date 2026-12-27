// m1.sweep-orphan-containers (ADR-015 r10.3): at worker start and every 10 minutes. The backstop
// that keeps FR-M1-046 true when the run's own job can no longer end it, and the only cleanup of
// containers and volumes that a dead worker left.
import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  m1,
  m5,
  type CallContext,
  type CorrelationId,
  type IsoUtcString,
  type SweepOrphanContainersPayload,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { RunRecoveryService } from "../application/run-recovery.service.js";
import { type LeftoverRun, RunDockerClient } from "../infra/docker/run-docker.client.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";

const QUEUE = "m1.sweep-orphan-containers";
export const SWEEP_INTERVAL_SECONDS = 600;
/** ADR-015 r10.3: a live worker gets this long past the run limit to end the run itself. */
const GRACE_MS = 5 * 60_000;

@Injectable()
export class SweepOrphanContainersHandler implements OnModuleInit {
  private readonly logger = new Logger(SweepOrphanContainersHandler.name);

  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly database: DatabaseService,
    private readonly execution: RunExecutionRepository,
    private readonly recovery: RunRecoveryService,
    private readonly docker: RunDockerClient,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.queue.providePeriodicPayloads(QUEUE, (at) => this.payloadsFor(at));
    this.queue.every(QUEUE, SWEEP_INTERVAL_SECONDS, (job) => this.sweep(job.data));
  }

  async payloadsFor(scheduledAt: Date): Promise<SweepOrphanContainersPayload[]> {
    const orgIds = await this.database.withTransaction((tx) =>
      this.execution.listOrganizationIdsInTx(tx),
    );
    return orgIds.map((orgId) => ({
      v: 1,
      correlationId: randomUUID() as CorrelationId,
      actor: { kind: "system", component: "m1.orphan-sweeper" },
      orgId,
      sweepAt: scheduledAt.toISOString() as IsoUtcString,
    }));
  }

  async sweep(payload: SweepOrphanContainersPayload): Promise<void> {
    const ctx = await this.permissions.forJob(payload, "system.containers.sweep");
    await this.endExpiredRuns(ctx);
    await this.removeOrphans();
  }

  private async endExpiredRuns(ctx: CallContext): Promise<void> {
    const limitMs = this.config.getOrThrow<number>("CHAINOPS_RUN_TIMEOUT_MINUTES") * 60_000;
    const startedBefore = new Date(Date.now() - limitMs - GRACE_MS);
    const expired = await this.database.withTransaction((tx) =>
      this.execution.findRunningStartedBeforeInTx(tx, ctx.organizationId, startedBefore),
    );
    for (const run of expired) {
      try {
        await this.recovery.recover(ctx, run);
      } catch (err) {
        // One bad run must not keep the others Running; the next sweep retries it.
        this.logger.error({ event: "sweep.run_not_recovered", runId: run.runId, err });
      }
    }
  }

  /**
   * ASSUMPTION: run containers belong to the install, not to an organization, so each
   * organization's job checks all of them; the repeats find nothing left to remove.
   */
  private async removeOrphans(): Promise<void> {
    let leftovers: LeftoverRun[];
    try {
      leftovers = await this.docker.listLeftovers();
    } catch (err) {
      // Local development can run without the Docker proxy; the next sweep tries again.
      this.logger.warn({ event: "sweep.docker_unavailable", err });
      return;
    }
    const statuses = await this.database.withTransaction((tx) =>
      this.execution.findStatusesInTx(
        tx,
        leftovers.map(({ runId }) => runId),
      ),
    );
    const expiredBefore = Date.now() - GRACE_MS;
    for (const { runId, deadlineAt } of leftovers) {
      // A decided outcome is not enough: a live worker may still be in its Cleanup stage.
      if (statuses.get(runId) !== "finished" && deadlineAt.getTime() >= expiredBefore) continue;
      try {
        await this.docker.removeLeftovers(runId);
        this.logger.log({ event: "sweep.leftovers_removed", runId });
      } catch (err) {
        this.logger.error({ event: "sweep.leftovers_not_removed", runId, err });
      }
    }
  }
}
