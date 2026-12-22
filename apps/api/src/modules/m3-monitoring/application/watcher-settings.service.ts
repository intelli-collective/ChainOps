import { Inject, Injectable } from "@nestjs/common";
import {
  m1,
  m5,
  type CallContext,
  type ErrorCode,
  type ProjectId,
  type WatcherId,
} from "@chainops/contracts";
import { toEventSignature, type AbiEvent } from "viem";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { WatchersRepository } from "../infra/watchers.repository.js";
import { watcherView } from "./watchers-query.service.js";
import type {
  AddSubscriptionBody,
  SetSubscriptionBody,
  UpdateWatcherSettingsBody,
} from "../http/watchers.schema.js";
import type { WatcherView, WatcherWithSubscriptions } from "./watcher-view.js";

class SettingsFieldError extends ValidationFailedError {
  override readonly code: ErrorCode;
  constructor(code: "PLATFORM_VALIDATION_FAILED", path: string, message: string) {
    super([{ code, path, message }]);
    this.code = code;
  }
}
const notFound = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Watcher not found." });
const stale = () =>
  toProblem({
    category: "staleContext",
    code: "M3_WATCHER_SETTINGS_STALE",
    message: "This watcher was just updated. Reload to see the latest.",
  });

@Injectable()
export class WatcherSettingsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly watchers: WatchersRepository,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
  ) {}

  private async assertManage(ctx: CallContext, projectId: ProjectId) {
    await this.permissions.assertCan(ctx, "watcher.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
  }

  /** Confirmations may only rise (ADR-023 r4.2). Poll interval range is schema-enforced. */
  async updateSettings(
    ctx: CallContext,
    projectId: ProjectId,
    watcherId: WatcherId,
    input: UpdateWatcherSettingsBody,
  ): Promise<WatcherView> {
    await this.assertManage(ctx, projectId);
    return this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const row = await this.watchers.findInTx(tx, projectId, watcherId);
      if (!row) throw notFound();
      if (row.revisionToken !== input.expectedUpdatedAt) throw stale();
      if (input.confirmations < row.confirmations)
        throw new SettingsFieldError(
          "PLATFORM_VALIDATION_FAILED",
          "confirmations",
          "Confirmations can only increase.",
        );
      const changedFields = [
        ...(input.confirmations !== row.confirmations ? ["confirmations"] : []),
        ...(input.pollIntervalMs !== row.pollIntervalMs ? ["pollIntervalMs"] : []),
      ];
      if (!changedFields.length) return watcherView(row);
      const updated = await this.watchers.updateSettingsInTx(
        tx,
        row,
        input.confirmations,
        input.pollIntervalMs,
      );
      if (!updated) throw stale();
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.watcher.settings_changed",
        resource: { type: "watcher", id: watcherId },
        organizationId: ctx.organizationId,
        projectId,
        detailsSchemaVersion: 1,
        details: {
          watcherId,
          change: changedFields.includes("confirmations")
            ? "confirmations_changed"
            : "poll_interval_changed",
          changedFields,
        },
      });
      return watcherView(updated);
    });
  }

  /** Toggling to enabled queues a one-time backfill (LATER-M3-007); disabling never un-indexes. */
  async setSubscription(
    ctx: CallContext,
    projectId: ProjectId,
    watcherId: WatcherId,
    signature: string,
    input: SetSubscriptionBody,
  ): Promise<WatcherWithSubscriptions> {
    await this.assertManage(ctx, projectId);
    await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const row = await this.watchers.findInTx(tx, projectId, watcherId);
      if (!row) throw notFound();
      const current = await this.watchers.subscriptionsInTx(tx, watcherId);
      const existing = current.find((item) => item.signature === signature);
      if (!existing) throw notFound();
      if (existing.enabled === input.enabled) return;
      const updated = await this.watchers.setSubscriptionInTx(
        tx,
        watcherId,
        signature,
        input.enabled,
      );
      if (!updated) throw notFound();
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.watcher.settings_changed",
        resource: { type: "watcher", id: watcherId },
        organizationId: ctx.organizationId,
        projectId,
        detailsSchemaVersion: 1,
        details: {
          watcherId,
          change: input.enabled ? "subscription_enabled" : "subscription_disabled",
          changedFields: [signature],
        },
      });
      if (input.enabled)
        await this.queue.sendInTx(
          tx,
          "m3.backfill-subscription",
          {
            v: 1,
            actor: ctx.actor,
            orgId: ctx.organizationId,
            projectId,
            correlationId: ctx.correlationId,
            watcherId,
            eventSignature: signature,
          },
          { singletonKey: `backfill:${watcherId}:${signature}` },
        );
    });
    return this.detail(projectId, watcherId);
  }

  /** Adds a subscription for an ABI event the watcher does not already subscribe to. */
  async addSubscription(
    ctx: CallContext,
    projectId: ProjectId,
    watcherId: WatcherId,
    input: AddSubscriptionBody,
  ): Promise<WatcherWithSubscriptions> {
    await this.assertManage(ctx, projectId);
    // Provider reads finish before the write transaction (BE-12).
    const context = await this.database.withTransaction((tx) =>
      this.watchers.contextInTx(tx, watcherId),
    );
    if (!context) throw notFound();
    const artifact = await this.artifacts.get(ctx, context.artifactId);
    if (!artifact.ok) throw toProblem(artifact.error);
    const signatures = new Set(
      artifact.value.abi
        .filter((item) => item.type === "event")
        .map((item) => toEventSignature(item as AbiEvent)),
    );
    if (!signatures.has(input.eventSignature))
      throw new SettingsFieldError(
        "PLATFORM_VALIDATION_FAILED",
        "eventSignature",
        "Choose an event from this contract's ABI.",
      );
    await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const row = await this.watchers.findInTx(tx, projectId, watcherId);
      if (!row) throw notFound();
      const { added } = await this.watchers.addSubscriptionInTx(
        tx,
        watcherId,
        input.eventSignature,
      );
      if (!added) return;
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.watcher.settings_changed",
        resource: { type: "watcher", id: watcherId },
        organizationId: ctx.organizationId,
        projectId,
        detailsSchemaVersion: 1,
        details: {
          watcherId,
          change: "subscription_added",
          changedFields: [input.eventSignature],
        },
      });
      await this.queue.sendInTx(
        tx,
        "m3.backfill-subscription",
        {
          v: 1,
          actor: ctx.actor,
          orgId: ctx.organizationId,
          projectId,
          correlationId: ctx.correlationId,
          watcherId,
          eventSignature: input.eventSignature,
        },
        { singletonKey: `backfill:${watcherId}:${input.eventSignature}` },
      );
    });
    return this.detail(projectId, watcherId);
  }

  /** Re-reads the watcher and its subscriptions after a write, so every mutation is consistent. */
  private async detail(
    projectId: ProjectId,
    watcherId: WatcherId,
  ): Promise<WatcherWithSubscriptions> {
    return this.database.withTransaction(async (tx) => {
      const row = await this.watchers.findInTx(tx, projectId, watcherId);
      if (!row) throw notFound();
      const subscriptions = await this.watchers.subscriptionsInTx(tx, watcherId);
      return {
        ...watcherView(row),
        eventCount: subscriptions.filter((item) => item.enabled).length,
        subscriptions,
      };
    });
  }
}
