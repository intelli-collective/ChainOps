import { Inject, Injectable } from "@nestjs/common";
import {
  m1,
  m3,
  m5,
  type CallContext,
  type IsoUtcString,
  type ProjectId,
  type RegistryEntryId,
  type WatcherId,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import { WatchersRepository, type WatcherRow } from "../infra/watchers.repository.js";
import type { AbiSourceView, WatcherView, WatchersPage, WatcherDetail } from "./watcher-view.js";

export function watcherView(row: WatcherRow): WatcherView {
  return {
    id: row.id,
    registryEntryId: row.registryEntryId,
    environmentId: row.environmentId,
    contractName: row.contractName ?? null,
    eventCount: row.eventCount ?? 0,
    contractAddress: row.contractAddress,
    chainId: row.chainId.toString(),
    state: row.state,
    pauseReason: row.pauseReason,
    startBlock: row.startBlock.toString(),
    lastIndexedBlock: row.lastIndexedBlock?.toString() ?? null,
    pollIntervalMs: row.pollIntervalMs,
    confirmations: row.confirmations,
    lastErrorCode: row.lastErrorCode,
    updatedAt: row.updatedAt.toISOString(),
    checkpointSavedAt: row.checkpointSavedAt?.toISOString() ?? null,
  };
}
const notFound = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Watcher not found." });

@Injectable()
export class WatchersQueryService implements m3.WatcherReadService {
  constructor(
    private readonly database: DatabaseService,
    private readonly watchers: WatchersRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
  ) {}

  private async assertView(ctx: CallContext, projectId: ProjectId) {
    if (
      ctx.projectId !== projectId ||
      !(
        await this.permissions.can(ctx, "project.view", {
          type: "project",
          id: projectId,
          organizationId: ctx.organizationId,
          projectId,
        })
      ).allowed
    )
      throw notFound();
  }
  async list(
    ctx: CallContext,
    projectId: ProjectId,
    limit: number,
    after: WatcherId | null,
  ): Promise<WatchersPage> {
    await this.assertView(ctx, projectId);
    const rows = await this.database.withTransaction((tx) =>
      this.watchers.listInTx(tx, projectId, limit + 1, after),
    );
    const page = rows.slice(0, limit);
    const manage = await this.permissions.can(ctx, "watcher.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    return {
      items: page.map(watcherView),
      nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
      canManage: manage.allowed,
    };
  }
  async get(ctx: CallContext, projectId: ProjectId, watcherId: WatcherId): Promise<WatcherDetail> {
    await this.assertView(ctx, projectId);
    const found = await this.database.withTransaction(async (tx) => {
      const row = await this.watchers.findInTx(tx, projectId, watcherId);
      if (!row) return null;
      return {
        row,
        subscriptions: await this.watchers.subscriptionsInTx(tx, row.id),
        context: await this.watchers.contextInTx(tx, row.id),
      };
    });
    if (!found) throw notFound();
    const { row, subscriptions, context } = found;
    // Provider reads happen outside the transaction (BE-12). Display-only: a failure here
    // never blocks the rest of the watcher detail page, it only leaves abiSource empty.
    const abiSource = context ? await this.abiSourceView(ctx, context.artifactId) : null;
    const manage = await this.permissions.can(ctx, "watcher.manage", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    return {
      ...watcherView(row),
      eventCount: subscriptions.filter((item) => item.enabled).length,
      subscriptions,
      abiSource,
      canManage: manage.allowed,
    };
  }
  private async abiSourceView(
    ctx: CallContext,
    artifactId: Parameters<m1.ArtifactReadService["get"]>[1],
  ): Promise<AbiSourceView | null> {
    const artifact = await this.artifacts.get(ctx, artifactId);
    if (!artifact.ok) return null;
    const evidence = await this.runs.getEvidence(ctx, artifact.value.ref.runId);
    if (!evidence.ok) return null;
    return {
      contractName: artifact.value.ref.contractName,
      sourcePath: artifact.value.ref.sourcePath,
      sourceRevision: evidence.value.commitSha.slice(0, 7),
      pipelineEvidenceRunNumber: evidence.value.runNumber,
    };
  }
  async getStatusForRegistryEntries(
    ctx: CallContext,
    ids: readonly RegistryEntryId[],
  ): Promise<ReadonlyMap<RegistryEntryId, m3.WatcherStatusView | null>> {
    if (!ctx.projectId) throw notFound();
    await this.assertView(ctx, ctx.projectId);
    const rows = await this.database.withTransaction((tx) =>
      this.watchers.forRegistryInTx(tx, ctx.projectId!, ids),
    );
    const result = new Map<RegistryEntryId, m3.WatcherStatusView | null>(
      ids.map((id) => [id, null]),
    );
    for (const row of rows)
      result.set(row.registryEntryId, {
        watcherId: row.id,
        state: row.state,
        pauseReason: row.pauseReason,
        lastIndexedBlock: row.lastIndexedBlock,
        // No reliable current head in a read-only API process; never invent zero lag.
        lagBlocks: null,
        updatedAt: row.updatedAt.toISOString() as IsoUtcString,
      });
    return result;
  }
}
