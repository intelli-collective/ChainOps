// ADR-023: one enabled watcher host; sequential timeouts prevent overlapping polls.
import { Inject, Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { randomUUID } from "node:crypto";
import {
  m1,
  m5,
  type CorrelationId,
  type JobEnvelope,
  type OrganizationId,
  type WatcherId,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformError } from "../../../platform/errors/platform.error.js";
import { WatchersRepository, type WatcherRow } from "../infra/watchers.repository.js";
import { WatcherFailuresRepository } from "../infra/watcher-failures.repository.js";
import { watcherHealth } from "../domain/watcher-health.js";
import { backoffDelayMs } from "../domain/watcher-backoff.js";
import { EventIndexerService } from "./event-indexer.service.js";

/** Consecutive RPC failures at which a watcher becomes Disconnected (ADR-023 r2.2). */
const DISCONNECT_THRESHOLD = 3;
const SAFE_INDEXER_REASONS = new Set([
  "RPC returned an out-of-range log",
  "RPC block evidence changed",
  "Log transaction missing from block",
  "Transaction receipt unavailable",
  "Checkpoint block unavailable",
  "Checkpoint block changed",
]);

type Target = Awaited<ReturnType<WatchersRepository["recoverableInTx"]>>[number];
type Loop = {
  target: Target;
  failures: number;
  successful: boolean;
  stopped: boolean;
  timer?: ReturnType<typeof setTimeout>;
  running?: Promise<void>;
};

@Injectable()
export class WatcherRuntimeService implements OnApplicationShutdown {
  private readonly loops = new Map<WatcherId, Loop>();
  private readonly logger = new Logger(WatcherRuntimeService.name);
  private shuttingDown = false;
  constructor(
    private readonly database: DatabaseService,
    private readonly watchers: WatchersRepository,
    private readonly config: ConfigService,
    @Inject(m1.RPC_CLIENT_FACTORY) private readonly rpc: m1.RpcClientFactory,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    private readonly indexer: EventIndexerService,
    private readonly failures: WatcherFailuresRepository,
  ) {}

  get enabled() {
    return this.config.getOrThrow<boolean>("CHAINOPS_WATCHERS_ENABLED");
  }
  get loopCount() {
    return this.loops.size;
  }
  async reconcile(orgId?: OrganizationId) {
    if (!this.enabled || this.shuttingDown) return;
    const targets = await this.database.withTransaction((tx) =>
      this.watchers.recoverableInTx(tx, orgId),
    );
    const current = new Set(targets.map((target) => target.watcher.id));
    for (const [id, loop] of this.loops)
      if ((!orgId || loop.target.context.organizationId === orgId) && !current.has(id))
        this.stop(id);
    for (const target of targets) this.start(target);
  }
  start(target: Target) {
    if (!this.enabled || this.shuttingDown || this.loops.has(target.watcher.id)) return;
    const loop: Loop = {
      target,
      failures: 0,
      successful: target.watcher.state !== "starting",
      stopped: false,
    };
    this.loops.set(target.watcher.id, loop);
    this.schedule(loop, 0);
  }
  private schedule(loop: Loop, delay: number) {
    loop.timer = setTimeout(() => {
      loop.running = this.poll(loop)
        .then(() => {
          if (!loop.stopped) {
            const next =
              loop.failures >= DISCONNECT_THRESHOLD
                ? backoffDelayMs(loop.failures - 2)
                : loop.target.watcher.pollIntervalMs;
            this.schedule(loop, next);
          }
        })
        .catch(() => {
          // Recovery retries an interrupted loop; never log errors which may contain RPC URLs.
          this.logger.warn({ code: "PLATFORM_UNAVAILABLE", watcherId: loop.target.watcher.id });
          this.stop(loop.target.watcher.id);
        });
    }, delay);
    loop.timer.unref();
  }
  private envelope(target: Target): JobEnvelope {
    return {
      v: 1,
      actor: { kind: "system", component: "m3.watcher" },
      orgId: target.context.organizationId,
      projectId: target.watcher.projectId,
      correlationId: randomUUID() as CorrelationId,
    };
  }
  private async poll(loop: Loop) {
    const envelope = this.envelope(loop.target);
    const lifecycleCtx = await this.permissions.forJob(envelope, "system.watcher.lifecycle");
    const row = await this.database.withTransaction((tx) =>
      this.watchers.findInTx(tx, loop.target.watcher.projectId, loop.target.watcher.id),
    );
    if (!row || row.state === "paused" || row.state === "error" || loop.stopped) {
      this.stop(loop.target.watcher.id);
      return;
    }
    const lifecycle = await this.lifecycle.getLifecycle(lifecycleCtx, row.projectId);
    if (lifecycle !== "active") {
      if (lifecycle === "archived")
        await this.database.withTransaction((tx) =>
          this.watchers.stateInTx(tx, row, "paused", null),
        );
      this.stop(row.id);
      return;
    }
    const ctx = await this.permissions.forJob(envelope, "system.watcher.run");
    let head: bigint | null = null;
    let permanentError = false;
    let errorCode: string | null = null;
    let position = row.lastIndexedBlock ?? row.startBlock - 1n;
    const hadPriorFailure = loop.failures > 0;
    let stage = "rpc_client";
    try {
      const client = await this.rpc.clientFor(ctx, row.environmentId, "monitor");
      if (!client.ok) throw new Error("RPC unavailable");
      stage = "chain_id";
      if (BigInt(await client.value.getChainId()) !== row.chainId) {
        permanentError = true;
        errorCode = "M1_RPC_ERROR";
        await this.recordFailure(ctx, row, errorCode, DISCONNECT_THRESHOLD);
      } else {
        stage = "latest_block";
        head = await client.value.getBlockNumber();
        stage = "index_events";
        position = await this.indexer.index(ctx, loop.target, row, client.value, head);
        loop.failures = 0;
        loop.successful = true;
        if (hadPriorFailure) await this.recoverFailures(ctx, row);
      }
    } catch (error) {
      loop.failures++;
      errorCode = error instanceof PlatformError ? error.code : "M1_RPC_ERROR";
      this.logger.warn({
        code: errorCode,
        stage,
        reason:
          error instanceof Error && SAFE_INDEXER_REASONS.has(error.message)
            ? error.message
            : undefined,
        watcherId: row.id,
      });
      await this.recordFailure(ctx, row, errorCode, loop.failures);
    }
    const confirmed = head === null ? null : head - BigInt(row.confirmations) + 1n;
    const lag = confirmed === null ? null : confirmed > position ? confirmed - position : 0n;
    const state = watcherHealth({
      previousState: row.state,
      paused: false,
      permanentError,
      consecutiveRpcFailures: loop.failures,
      hasSuccessfulPoll: loop.successful,
      lagBlocks: lag,
      lagThresholdBlocks: BigInt(row.lagThresholdBlocks),
    });
    // Indexing may have updated the checkpoint/revision; health CAS uses the latest row.
    if (state !== row.state) {
      const latest = await this.database.withTransaction((tx) =>
        this.watchers.findInTx(tx, row.projectId, row.id),
      );
      if (latest && latest.state !== "paused" && latest.state !== "error")
        await this.saveState(ctx, latest, state, errorCode);
    }
    if (state === "error") this.stop(row.id);
  }
  /** SM-11: a successful poll after a failure recovers every open incident for the watcher. */
  private async recoverFailures(
    ctx: Awaited<ReturnType<m5.PermissionService["forJob"]>>,
    row: WatcherRow,
  ) {
    const now = new Date();
    await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, row.projectId);
      if (!active.ok) return;
      const open = await this.failures.openForWatcherInTx(tx, row.id);
      for (const incident of open) await this.failures.recoverInTx(tx, incident, now);
    });
  }
  /** SM-11: group a repeat failure onto its open incident, or open a new one (LATER-M3-002). */
  private async recordFailure(
    ctx: Awaited<ReturnType<m5.PermissionService["forJob"]>>,
    row: WatcherRow,
    type: string,
    consecutiveFailures: number,
  ) {
    const now = new Date();
    const nextRetryAt =
      consecutiveFailures >= DISCONNECT_THRESHOLD
        ? new Date(now.getTime() + backoffDelayMs(consecutiveFailures - 2))
        : null;
    await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, row.projectId);
      if (!active.ok) return;
      const existing = await this.failures.openInTx(tx, row.id, type);
      if (existing) await this.failures.groupInTx(tx, existing, now, nextRetryAt);
      else await this.failures.createInTx(tx, row.projectId, row.id, type, now, nextRetryAt);
    });
  }
  private async saveState(
    ctx: Awaited<ReturnType<m5.PermissionService["forJob"]>>,
    row: WatcherRow,
    state: WatcherRow["state"],
    code: string | null,
  ) {
    await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, row.projectId);
      if (!active.ok) return;
      await this.watchers.stateInTx(tx, row, state, code);
    });
  }
  private stop(id: WatcherId) {
    const loop = this.loops.get(id);
    if (loop) {
      loop.stopped = true;
      clearTimeout(loop.timer);
      this.loops.delete(id);
      this.indexer.forget(id);
    }
  }
  async onApplicationShutdown() {
    this.shuttingDown = true;
    const pending = [...this.loops.values()].flatMap((loop) =>
      loop.running ? [loop.running] : [],
    );
    for (const id of this.loops.keys()) this.stop(id);
    await Promise.allSettled(pending);
  }
}
