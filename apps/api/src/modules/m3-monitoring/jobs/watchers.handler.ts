import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  m1,
  m5,
  type CorrelationId,
  type InitWatcherPayload,
  type IsoUtcString,
  type RecoverWatchersPayload,
  type StartWatcherPayload,
  type StopWatcherPayload,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { InitWatcherService } from "../application/init-watcher.service.js";
import { WatcherRuntimeService } from "../application/watcher-runtime.service.js";
import { WatchersRepository } from "../infra/watchers.repository.js";

@Injectable()
export class WatchersHandler implements OnModuleInit {
  private readonly pendingTargets = new Map<string, Promise<void>>();

  // Serialize lifecycle work on the designated host so a stop cannot disappear
  // between initialization's provider reads and its watcher insertion.
  private async forTarget<T>(key: string, work: () => Promise<T>): Promise<T> {
    const previous = this.pendingTargets.get(key);
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.pendingTargets.set(key, current);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.pendingTargets.get(key) === current) this.pendingTargets.delete(key);
    }
  }
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly initializer: InitWatcherService,
    private readonly runtime: WatcherRuntimeService,
    private readonly database: DatabaseService,
    private readonly watchers: WatchersRepository,
  ) {}
  onModuleInit() {
    if (!this.runtime.enabled) return;
    // Only the designated host consumes watcher jobs, so a new handoff starts its loop promptly.
    this.queue.register("m3.init-watcher", (job) => this.initialize(job.data));
    this.queue.register("m3.stop-watcher", (job) => this.pause(job.data));
    this.queue.register("m3.start-watcher", (job) => this.start(job.data));
    this.queue.providePeriodicPayloads("m3.recover-watchers", async (scheduledAt) => {
      const targets = await this.database.withTransaction((tx) =>
        this.watchers.recoverableInTx(tx),
      );
      return [...new Set(targets.map((target) => target.context.organizationId))].map((orgId) => ({
        v: 1,
        actor: { kind: "system", component: "m3.watcher-recovery" },
        orgId,
        correlationId: randomUUID() as CorrelationId,
        sweepAt: scheduledAt.toISOString() as IsoUtcString,
      }));
    });
    // The queue dispatches recovery on start (and periodically) after database/queue startup.
    // Nest bootstrap also runs for offline worker contexts and must not query the database.
    this.queue.every("m3.recover-watchers", 300, (job) => this.recover(job.data));
  }
  async initialize(payload: InitWatcherPayload) {
    const ctx = await this.permissions.forJob(payload, "system.watcher.lifecycle");
    await this.forTarget(
      `${payload.orgId}:${payload.projectId}:${payload.registryEntryId}`,
      async () => {
        await this.initializer.initialize(ctx, payload);
        await this.runtime.reconcile(payload.orgId);
      },
    );
  }
  async recover(payload: RecoverWatchersPayload) {
    await this.permissions.forJob(payload, "system.watcher.lifecycle");
    await this.runtime.reconcile(payload.orgId);
  }
  async pause(payload: StopWatcherPayload) {
    const ctx = await this.permissions.forJob(
      payload,
      payload.actor.kind === "user" ? "watcher.manage" : "system.watcher.lifecycle",
    );
    // Reject malformed direct invocations as well as queue payloads (which are schema checked).
    if (Boolean(payload.watcherId) === Boolean(payload.registryEntryId))
      throw new Error("Exactly one watcher target is required.");
    await this.forTarget(
      `${payload.orgId}:${payload.projectId}:${payload.registryEntryId ?? payload.watcherId}`,
      async () => {
        await this.database.withTransaction((tx) => this.watchers.pauseInTx(tx, payload));
        await this.runtime.reconcile(ctx.organizationId);
      },
    );
  }
  /**
   * Resume (ADR-023 r2): the API already moved Paused → Starting with this job in one transaction.
   * The loop restarts from the saved checkpoint, so events missed while Paused are indexed once.
   * A repeated delivery only reconciles again; a watcher paused since then stays Paused.
   */
  async start(payload: StartWatcherPayload) {
    // forJob refuses (non-retryable) when the actor lost `watcher.manage` or the project is archived.
    const ctx = await this.permissions.forJob(payload, "watcher.manage");
    await this.forTarget(`${payload.orgId}:${payload.projectId}:${payload.watcherId}`, () =>
      this.runtime.reconcile(ctx.organizationId),
    );
  }
}
