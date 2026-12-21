// FR-M3-007 / ADR-023 r2: user Disconnect (Pause) and Resume Monitoring.
// Not audited in MVP (ADR-028 r4.3, M3 AGENTS rule 7).
import { Inject, Injectable } from "@nestjs/common";
import {
  m1,
  m5,
  type CallContext,
  type ProjectId,
  type StopWatcherPayload,
  type WatcherId,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import { WatchersRepository } from "../infra/watchers.repository.js";
import type { WatcherDetail } from "./watcher-view.js";
import { WatchersQueryService } from "./watchers-query.service.js";

const notFound = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Watcher not found." });

@Injectable()
export class WatcherControlService {
  constructor(
    private readonly database: DatabaseService,
    private readonly watchers: WatchersRepository,
    private readonly query: WatchersQueryService,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
  ) {}

  private async assertManage(ctx: CallContext, projectId: ProjectId) {
    if (ctx.projectId !== projectId) throw notFound();
    await this.permissions.assertCan(ctx, "watcher.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
  }

  /** Paused at once; the stop job ends the worker loop. Pausing a Paused watcher changes nothing. */
  async pause(
    ctx: CallContext,
    projectId: ProjectId,
    watcherId: WatcherId,
  ): Promise<WatcherDetail> {
    await this.assertManage(ctx, projectId);
    await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const row = await this.watchers.lockInTx(tx, projectId, watcherId);
      if (!row) throw notFound();
      if (row.state === "paused") return;
      const payload: StopWatcherPayload = {
        v: 1,
        actor: ctx.actor,
        orgId: ctx.organizationId,
        correlationId: ctx.correlationId,
        projectId,
        watcherId,
        reason: "user",
      };
      await this.watchers.pauseInTx(tx, payload);
      await this.queue.sendInTx(tx, "m3.stop-watcher", payload, {
        singletonKey: `stop:${watcherId}:user`,
      });
    });
    return this.query.get(ctx, projectId, watcherId);
  }

  /** Paused → Starting; the loop restarts from the saved checkpoint, so missed events are read once. */
  async resume(
    ctx: CallContext,
    projectId: ProjectId,
    watcherId: WatcherId,
  ): Promise<WatcherDetail> {
    await this.assertManage(ctx, projectId);
    await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const row = await this.watchers.lockInTx(tx, projectId, watcherId);
      if (!row) throw notFound();
      // Already running or starting: a repeated Resume changes nothing.
      if (row.state !== "paused") return;
      if (row.pauseReason === "local_network_reset")
        throw toProblem({
          category: "ineligible",
          code: "M3_WATCHER_RESUME_NOT_ALLOWED",
          message: "This contract no longer exists on the local chain.",
        });
      if (!(await this.watchers.resumeInTx(tx, projectId, watcherId))) return;
      await this.queue.sendInTx(
        tx,
        "m3.start-watcher",
        {
          v: 1,
          actor: ctx.actor,
          orgId: ctx.organizationId,
          correlationId: ctx.correlationId,
          projectId,
          watcherId,
          cause: "user_resume",
        },
        { singletonKey: `start:${watcherId}` },
      );
    });
    return this.query.get(ctx, projectId, watcherId);
  }
}
