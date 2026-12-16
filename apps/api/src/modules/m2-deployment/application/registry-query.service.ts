// Registry HTTP reads (M2.4.F01/F02, #244): project.view check, decimal-string chainId/blockNumber,
// optional linked release (C-007) and ABI (C-017). Read-only, so archived projects still answer (ADR-024).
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
  m5,
  type Network,
  type ProjectId,
  type RegistryEntryId,
  type RegistryStatus,
  type Result,
  type RunId,
  type TxHash,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { type RegistryEntryRow, RegistryRepository } from "../infra/registry.repository.js";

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
}

export interface RegistryEntryDetail extends RegistryListItem {
  readonly txHash: TxHash;
  readonly deployBlockNumber: string;
  readonly deployBlockHash: BlockHash;
  readonly supersededByEntryId: RegistryEntryId | null;
  readonly supersededAt: IsoUtcString | null;
  readonly resetDetectedAt: IsoUtcString | null;
  readonly abi: ReadonlyArray<m1.AbiItem> | null;
  readonly compilerVersion: string | null;
}

function notFoundResult<T>(): Result<T> {
  return fail("notFound", "PLATFORM_NOT_FOUND", "Not found, or you don't have access.");
}

function toListItem(
  row: RegistryEntryRow,
  linkedRelease: LinkedReleaseSummary | null,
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
  ) {}

  async listForProject(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<Result<ReadonlyArray<RegistryListItem>>> {
    if (!(await this.canView(ctx, projectId))) return notFoundResult();
    const rows = await this.database.withTransaction((tx) =>
      this.repo.listEntriesByProjectInTx(tx, projectId),
    );
    if (rows.length === 0) return ok([]);

    const runSummaries = await this.readRunSummaries(
      ctx,
      rows.map((r) => r.runId),
    );
    return ok(
      rows.map((row) => {
        const run = runSummaries.get(row.runId);
        return toListItem(row, run ? { runNumber: run.runNumber, commitSha: run.commitSha } : null);
      }),
    );
  }

  async getById(
    ctx: CallContext,
    projectId: ProjectId,
    entryId: RegistryEntryId,
  ): Promise<Result<RegistryEntryDetail>> {
    if (!(await this.canView(ctx, projectId))) return notFoundResult();
    const row = await this.database.withTransaction((tx) =>
      this.repo.findEntryByIdInProjectInTx(tx, projectId, entryId),
    );
    if (!row) return notFoundResult();

    const [runSummaries, artifact] = await Promise.all([
      this.readRunSummaries(ctx, [row.runId]),
      this.readArtifact(ctx, row.artifactId),
    ]);
    const run = runSummaries.get(row.runId);

    return ok({
      ...toListItem(row, run ? { runNumber: run.runNumber, commitSha: run.commitSha } : null),
      txHash: row.txHash,
      deployBlockNumber: row.deployBlockNumber.toString(),
      deployBlockHash: row.deployBlockHash,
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
