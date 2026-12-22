// FR-M3-003 / LATER-M3-020: manual Add Contract and watcher removal (ADR-023 r3.1).
// Removal is audited (ADR-028 §10.3, m3.watcher.removed); add reuses m3.watcher.added (manual source).
import { Inject, Injectable } from "@nestjs/common";
import {
  m1,
  m2,
  m5,
  REQUIRED_CONFIRMATIONS,
  type CallContext,
  type ProjectId,
  type RegistryEntryId,
  type WatcherId,
} from "@chainops/contracts";
import { toEventSignature, type AbiEvent } from "viem";
import type { Tx } from "../../../platform/db/database.service.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import { WatchersRepository, type WatcherRow } from "../infra/watchers.repository.js";
import type { WatcherDetail } from "./watcher-view.js";
import { WatchersQueryService } from "./watchers-query.service.js";
import type { WatcherTargetsView } from "../http/watchers.schema.js";

const notFound = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Watcher not found." });

/**
 * Configuration-List.md: `CHAINOPS_WATCHER_POLL_LOCAL_SECONDS` / `_SEPOLIA_SECONDS` are
 * worker-only (CFG-04); the api process never loads them. This service runs under the api
 * runtime (`MonitoringHttpModule`), so it uses the same values as fixed literals, matching
 * `init-watcher.service.ts`'s own (worker-side, config-read) defaults.
 */
const pollIntervalSeconds = { local_hardhat: 2, sepolia: 12 } as const;

@Injectable()
export class WatcherRegistrationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly watchers: WatchersRepository,
    private readonly query: WatchersQueryService,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m1.ENVIRONMENT_READ_SERVICE) private readonly environments: m1.EnvironmentReadService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m2.REGISTRY_READ_SERVICE) private readonly registry: m2.RegistryReadService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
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

  /** FR-M3-003 Add Contract: the project's active Registry entries, for the picker. */
  async targets(ctx: CallContext, projectId: ProjectId): Promise<WatcherTargetsView> {
    await this.assertManage(ctx, projectId);
    const releases = await this.registry.listActiveReleases(ctx, projectId);
    return {
      items: releases.map((release) => ({
        registryEntryId: release.registryEntryId,
        contractName: release.contractName,
        contractAddress: release.contractAddress,
        network: release.network,
      })),
    };
  }

  /**
   * ADR-023 r3.1: at most one watcher per Registry entry, ever. A first Add Contract creates it;
   * one already watching (or re-added after removal) just resumes/returns, never a duplicate row.
   */
  async addContract(
    ctx: CallContext,
    projectId: ProjectId,
    registryEntryId: RegistryEntryId,
  ): Promise<WatcherDetail> {
    await this.assertManage(ctx, projectId);
    // Provider reads happen outside the write transaction (BE-12), same as the deployment handoff.
    const release = await this.registry.getReleaseEvidence(ctx, registryEntryId);
    if (!release.ok) throw toProblem(release.error);
    const target = release.value;
    // Error-Codes.md: M3_REGISTRY_ENTRY_NOT_WATCHABLE (Add Contract for a non-active release).
    if (target.lifecycle !== "active")
      throw toProblem({
        category: "ineligible",
        code: "M3_REGISTRY_ENTRY_NOT_WATCHABLE",
        message: "This entry was reset and can't be watched.",
      });
    const [environment, artifact] = await Promise.all([
      this.environments.getDescriptor(ctx, target.environmentId),
      this.artifacts.get(ctx, target.artifactId),
    ]);
    if (!environment.ok) throw toProblem(environment.error);
    if (!artifact.ok) throw toProblem(artifact.error);
    const env = environment.value;
    if (env.projectId !== projectId) throw notFound();
    const signatures = [
      ...new Set(
        artifact.value.abi
          .filter((item) => item.type === "event")
          .map((item) => toEventSignature(item as AbiEvent)),
      ),
    ];
    const recordAddedAndQueueStart = async (
      tx: Tx,
      watcher: Pick<WatcherRow, "id" | "registryEntryId" | "contractAddress">,
    ) => {
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.watcher.added",
        resource: { type: "watcher", id: watcher.id },
        organizationId: ctx.organizationId,
        projectId,
        operationKey: `watcher:${registryEntryId}`,
        detailsSchemaVersion: 1,
        details: {
          watcherId: watcher.id,
          registryEntryId: watcher.registryEntryId,
          network: env.network,
          contractAddress: watcher.contractAddress,
          source: "manual",
        },
      });
      await this.queue.sendInTx(
        tx,
        "m3.start-watcher",
        {
          v: 1,
          actor: ctx.actor,
          orgId: ctx.organizationId,
          correlationId: ctx.correlationId,
          projectId,
          watcherId: watcher.id,
          cause: "manual_add",
        },
        { singletonKey: `start:${watcher.id}` },
      );
    };
    const watcherId = await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const row = await this.watchers.createInTx(
        tx,
        {
          projectId,
          registryEntryId,
          environmentId: target.environmentId,
          chainId: BigInt(env.chainId),
          contractAddress: target.contractAddress,
          startBlock: target.deployBlockNumber,
          confirmations: Math.max(env.confirmations, Number(REQUIRED_CONFIRMATIONS[env.network])),
          pollIntervalMs: pollIntervalSeconds[env.network] * 1000,
          lagThresholdBlocks: env.network === "local_hardhat" ? 5 : 10,
          state: "starting",
          pauseReason: null,
          createdByUserId: ctx.actor.kind === "user" ? ctx.actor.userId : undefined,
        },
        {
          organizationId: ctx.organizationId,
          artifactId: target.artifactId,
          contractName: target.contractName,
        },
        signatures,
      );
      if (row) {
        await recordAddedAndQueueStart(tx, row);
        return row.id;
      }
      // Already watching (ADR-023 r3.1): find the one row, not filtered by removal (LATER-M3-020).
      const [existing] = await this.watchers.forRegistryInTx(tx, projectId, [registryEntryId]);
      if (!existing) throw notFound();
      if (existing.removedAt === null) return existing.id;
      // Removed: re-adding resumes the same row, in this transaction (never the filtered lock
      // the public Resume route uses — a removed watcher must stay hidden from that route).
      if (existing.pauseReason === "local_network_reset")
        throw toProblem({
          category: "ineligible",
          code: "M3_WATCHER_RESUME_NOT_ALLOWED",
          message: "This contract no longer exists on the local chain.",
        });
      if (await this.watchers.resumeInTx(tx, projectId, existing.id))
        await recordAddedAndQueueStart(tx, existing);
      return existing.id;
    });
    return this.query.get(ctx, projectId, watcherId);
  }

  /** LATER-M3-020: stop the watcher and hide it; events and alerts stay, never deleted (DB-24). */
  async removeContract(
    ctx: CallContext,
    projectId: ProjectId,
    watcherId: WatcherId,
  ): Promise<void> {
    await this.assertManage(ctx, projectId);
    const userId = ctx.actor.kind === "user" ? ctx.actor.userId : undefined;
    if (!userId) throw notFound();
    await this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      const row = await this.watchers.lockAnyInTx(tx, projectId, watcherId);
      if (!row) throw notFound();
      if (row.removedAt !== null) return;
      if (row.state !== "paused") {
        await this.watchers.pauseInTx(tx, {
          v: 1,
          actor: ctx.actor,
          orgId: ctx.organizationId,
          correlationId: ctx.correlationId,
          projectId,
          watcherId,
          reason: "user",
        });
        await this.queue.sendInTx(
          tx,
          "m3.stop-watcher",
          {
            v: 1,
            actor: ctx.actor,
            orgId: ctx.organizationId,
            correlationId: ctx.correlationId,
            projectId,
            watcherId,
            reason: "user",
          },
          { singletonKey: `stop:${watcherId}:user` },
        );
      }
      if (!(await this.watchers.removeInTx(tx, projectId, watcherId, userId))) return;
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.watcher.removed",
        resource: { type: "watcher", id: watcherId },
        organizationId: ctx.organizationId,
        projectId,
        operationKey: `watcher:${row.registryEntryId}`,
        detailsSchemaVersion: 1,
        details: { watcherId, registryEntryId: row.registryEntryId },
      });
    });
  }
}
