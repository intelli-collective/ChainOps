import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import {
  m1,
  m5,
  type CorrelationId,
  type InitWatcherPayload,
  type IsoUtcString,
  type RecoverWatchersPayload,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { InitWatcherService } from "../application/init-watcher.service.js";
import { WatcherRuntimeService } from "../application/watcher-runtime.service.js";
import { WatchersRepository } from "../infra/watchers.repository.js";

@Injectable()
export class WatchersHandler implements OnModuleInit {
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
    await this.initializer.initialize(ctx, payload);
    await this.runtime.reconcile(payload.orgId);
  }
  async recover(payload: RecoverWatchersPayload) {
    await this.permissions.forJob(payload, "system.watcher.lifecycle");
    await this.runtime.reconcile(payload.orgId);
  }
}
