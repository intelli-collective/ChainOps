// Registry HTTP reads (M2.4.F01/F02, #244): project.view check, decimal-string chainId/blockNumber,
// cursor pagination (API-15), optional linked release (C-007) and ABI (C-017).
// Read-only, so archived projects still answer (ADR-024).
import { Inject, Injectable } from "@nestjs/common";
import {
  type Address,
  type ArtifactId,
  type BlockHash,
  type CallContext,
  type DeploymentAttemptId,
  type EnvironmentId,
  type IsoUtcString,
  m1,
  m3,
  m5,
  type Network,
  type Page,
  type ProjectId,
  type RegistryEntryId,
  type RegistryStatus,
  type Result,
  type RunId,
  type TxHash,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { toWatcherDisplay } from "../domain/watcher-display.js";
import {
  type RegistryCursor,
  type RegistryEntryRow,
  RegistryRepository,
} from "../infra/registry.repository.js";

export interface LinkedReleaseSummary {
  readonly runNumber: number;
  readonly commitSha: string | null;
}

export interface RegistryListItem {
  readonly id: RegistryEntryId;
  readonly projectId: ProjectId;
  readonly deploymentId: DeploymentAttemptId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly environmentId: EnvironmentId;
  readonly network: Network;
  readonly chainId: string;
  readonly contractName: string;
  readonly version: number;
  readonly address: Address;
  readonly status: RegistryStatus;
  readonly registeredAt: IsoUtcString;
  readonly linkedRelease: LinkedReleaseSummary | null;
  /** C-025 / DEC-M2-013. `null` = M3 could not be read, so the screen says "Unavailable", not "Not monitored". */
  readonly watcher: m3.WatcherDisplay | null;
}

export interface RegistryEntryDetail extends RegistryListItem {
  readonly txHash: TxHash;
  readonly deployBlockNumber: string;
  readonly deployBlockHash: BlockHash;
  readonly confirmedAt: IsoUtcString;
  readonly supersededByEntryId: RegistryEntryId | null;
  readonly supersededAt: IsoUtcString | null;
  readonly resetDetectedAt: IsoUtcString | null;
  readonly abi: ReadonlyArray<m1.AbiItem> | null;
  readonly compilerVersion: string | null;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CURSOR_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

export function encodeRegistryCursor(row: {
  readonly registeredAt: Date;
  readonly registeredAtText?: string;
  readonly id: RegistryEntryId;
}): string {
  return Buffer.from(
    JSON.stringify({ t: row.registeredAtText ?? row.registeredAt.toISOString(), id: row.id }),
  ).toString("base64url");
}

export function decodeRegistryCursor(raw: string): RegistryCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as {
      t?: unknown;
      id?: unknown;
    };
    if (
      typeof parsed.t !== "string" ||
      !CURSOR_TIMESTAMP.test(parsed.t) ||
      Number.isNaN(Date.parse(parsed.t)) ||
      typeof parsed.id !== "string" ||
      !UUID_REGEX.test(parsed.id)
    ) {
      return null;
    }
    return { registeredAt: parsed.t, id: parsed.id as RegistryEntryId };
  } catch {
    return null;
  }
}

function notFoundResult<T>(): Result<T> {
  return fail("notFound", "PLATFORM_NOT_FOUND", "Not found, or you don't have access.");
}

function toListItem(
  row: RegistryEntryRow,
  linkedRelease: LinkedReleaseSummary | null,
  watcher: m3.WatcherDisplay | null,
): RegistryListItem {
  return {
    id: row.id,
    projectId: row.projectId,
    deploymentId: row.deploymentId,
    runId: row.runId,
    artifactId: row.artifactId,
    environmentId: row.environmentId,
    network: row.network,
    chainId: row.chainId.toString(),
    contractName: row.contractName,
    version: row.version,
    address: row.address,
    status: row.status,
    registeredAt: row.registeredAt.toISOString() as IsoUtcString,
    linkedRelease,
    watcher,
  };
}

@Injectable()
export class RegistryQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repo: RegistryRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m3.WATCHER_READ_SERVICE) private readonly watchers: m3.WatcherReadService,
  ) {}

  async listForProject(
    ctx: CallContext,
    projectId: ProjectId,
    options: { readonly limit: number; readonly cursor?: RegistryCursor } = { limit: 25 },
  ): Promise<Result<Page<RegistryListItem>>> {
    if (!(await this.canView(ctx, projectId))) return notFoundResult();
    const rows = await this.database.withTransaction((tx) =>
      this.repo.listEntriesByProjectInTx(tx, projectId, {
        limit: options.limit + 1,
        cursor: options.cursor,
      }),
    );
    const hasMore = rows.length > options.limit;
    const pageRows = hasMore ? rows.slice(0, options.limit) : rows;
    const last = pageRows.at(-1);
    const nextCursor = hasMore && last ? encodeRegistryCursor(last) : null;

    if (pageRows.length === 0) return ok({ items: [], nextCursor: null });

    const [runSummaries, watcherDisplays] = await Promise.all([
      this.readRunSummaries(
        ctx,
        pageRows.map((r) => r.runId),
      ),
      this.readWatchers(
        ctx,
        pageRows.map((r) => r.id),
      ),
    ]);
    return ok({
      items: pageRows.map((row) => {
        const run = runSummaries.get(row.runId);
        return toListItem(
          row,
          run ? { runNumber: run.runNumber, commitSha: run.commitSha } : null,
          watcherDisplays.get(row.id) ?? null,
        );
      }),
      nextCursor,
    });
  }

  async getById(
    ctx: CallContext,
    projectId: ProjectId,
    entryId: RegistryEntryId,
  ): Promise<Result<RegistryEntryDetail>> {
    if (!(await this.canView(ctx, projectId))) return notFoundResult();
    const found = await this.database.withTransaction((tx) =>
      this.repo.findEntryByIdInProjectInTx(tx, projectId, entryId),
    );
    if (!found) return notFoundResult();
    const { entry: row } = found;
    const confirmedAt =
      found.confirmedAt instanceof Date
        ? (found.confirmedAt.toISOString() as IsoUtcString)
        : (new Date(found.confirmedAt).toISOString() as IsoUtcString);

    const [runSummaries, artifact, watcherDisplays] = await Promise.all([
      this.readRunSummaries(ctx, [row.runId]),
      this.readArtifact(ctx, row.artifactId),
      this.readWatchers(ctx, [row.id]),
    ]);
    const run = runSummaries.get(row.runId);

    return ok({
      ...toListItem(
        row,
        run ? { runNumber: run.runNumber, commitSha: run.commitSha } : null,
        watcherDisplays.get(row.id) ?? null,
      ),
      txHash: row.txHash,
      deployBlockNumber: row.deployBlockNumber.toString(),
      deployBlockHash: row.deployBlockHash,
      confirmedAt,
      supersededByEntryId: row.supersededByEntryId,
      supersededAt: row.supersededAt ? (row.supersededAt.toISOString() as IsoUtcString) : null,
      resetDetectedAt: row.resetDetectedAt
        ? (row.resetDetectedAt.toISOString() as IsoUtcString)
        : null,
      abi: artifact ? artifact.abi : null,
      compilerVersion: artifact ? artifact.compilerVersion : null,
    });
  }

  private async readRunSummaries(
    ctx: CallContext,
    runIds: ReadonlyArray<RunId>,
  ): Promise<ReadonlyMap<RunId, m1.RunSummary>> {
    const unique = [...new Set(runIds)];
    if (unique.length === 0) return new Map();
    try {
      return await this.runs.getRunSummaries(ctx, unique);
    } catch {
      return new Map();
    }
  }

  /** One batched C-025 read. If M3 fails, the map is empty and the screen shows "Unavailable". */
  private async readWatchers(
    ctx: CallContext,
    ids: ReadonlyArray<RegistryEntryId>,
  ): Promise<ReadonlyMap<RegistryEntryId, m3.WatcherDisplay>> {
    try {
      const views = await this.watchers.getStatusForRegistryEntries(ctx, ids);
      return new Map(ids.map((id) => [id, toWatcherDisplay(views.get(id))] as const));
    } catch {
      return new Map();
    }
  }

  private async readArtifact(
    ctx: CallContext,
    artifactId: ArtifactId,
  ): Promise<m1.ArtifactDetail | null> {
    try {
      const result = await this.artifacts.get(ctx, artifactId);
      return result.ok ? result.value : null;
    } catch {
      return null;
    }
  }

  private async canView(ctx: CallContext, projectId: ProjectId): Promise<boolean> {
    const decision = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    return decision.allowed;
  }
}
