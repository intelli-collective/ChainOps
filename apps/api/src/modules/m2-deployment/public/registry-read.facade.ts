// Real C-026 RegistryReadService facade (ADR-027 rules 3.5-3.6).
import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  type EnvironmentId,
  type IsoUtcString,
  m2,
  m5,
  type ProjectId,
  type RegistryEntryId,
  type Result,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { RegistryRepository, type ReleaseEvidenceRow } from "../infra/registry.repository.js";

const NOT_FOUND_MESSAGE = "Not found, or you don't have access.";

function toReleaseEvidence(row: ReleaseEvidenceRow): m2.ReleaseEvidence {
  const { entry } = row;
  const confirmedAt =
    row.confirmedAt instanceof Date
      ? (row.confirmedAt.toISOString() as IsoUtcString)
      : (new Date(row.confirmedAt).toISOString() as IsoUtcString);
  return {
    registryEntryId: entry.id,
    deploymentAttemptId: entry.deploymentId,
    runId: entry.runId,
    artifactId: entry.artifactId,
    environmentId: entry.environmentId,
    network: entry.network,
    contractName: entry.contractName,
    txHash: entry.txHash,
    contractAddress: entry.address,
    deployBlockNumber: entry.deployBlockNumber,
    confirmedAt,
    version: entry.version,
    lifecycle: entry.status,
    requestedByUserId: row.requestedByUserId,
  };
}

@Injectable()
export class RegistryReadFacade implements m2.RegistryReadService {
  constructor(
    private readonly database: DatabaseService,
    private readonly repo: RegistryRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE)
    private readonly lifecycle: m5.ProjectLifecycleService,
  ) {}

  async getReleaseEvidence(
    ctx: CallContext,
    registryEntryId: RegistryEntryId,
  ): Promise<Result<m2.ReleaseEvidence>> {
    const row = await this.database.withTransaction((tx) =>
      this.repo.findEvidenceByIdInTx(tx, registryEntryId),
    );
    if (!row) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    const allowed = await this.canReadEvidence(ctx, row.entry.projectId);
    if (!allowed) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    return ok(toReleaseEvidence(row));
  }

  async listActiveReleases(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<m2.ReleaseEvidence>> {
    if (!(await this.canView(ctx, projectId))) return [];
    const rows = await this.database.withTransaction((tx) =>
      this.repo.listActiveEvidenceByProjectInTx(tx, projectId),
    );
    return rows.map(toReleaseEvidence);
  }

  async listLatestReleases(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<m2.LatestRelease>> {
    if (!(await this.canView(ctx, projectId))) return [];
    const rows = await this.database.withTransaction((tx) =>
      this.repo.listActiveEvidenceByProjectInTx(tx, projectId),
    );
    const latestByEnv = new Map<EnvironmentId, m2.ReleaseEvidence>();
    for (const row of rows) {
      if (!latestByEnv.has(row.entry.environmentId)) {
        latestByEnv.set(row.entry.environmentId, toReleaseEvidence(row));
      }
    }
    return [...latestByEnv.entries()].map(([environmentId, release]) => ({
      environmentId,
      release,
    }));
  }

  async getLatestDeployments(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<m2.DeploymentSummary>> {
    if (!(await this.canView(ctx, projectId))) return [];
    const rows = await this.database.withTransaction((tx) =>
      this.repo.listDeploymentsNewestFirstInTx(tx, projectId),
    );
    const latestByEnv = new Map<EnvironmentId, m2.DeploymentSummary>();
    for (const row of rows) {
      if (latestByEnv.has(row.environmentId)) continue;
      latestByEnv.set(row.environmentId, {
        deploymentAttemptId: row.id,
        environmentId: row.environmentId,
        runId: row.runId,
        contractName: row.contractName,
        status: row.status,
        stage: row.stage,
        failureReason: row.failureReason,
        registrySyncStatus: row.registrySyncStatus,
        requestedAt: row.createdAt.toISOString() as IsoUtcString,
      });
    }
    return [...latestByEnv.values()];
  }

  private async canReadEvidence(ctx: CallContext, projectId: ProjectId): Promise<boolean> {
    if (ctx.actor.kind !== "system") return this.canView(ctx, projectId);
    if (ctx.actor.component !== "m3.watcher" || ctx.projectId !== projectId) return false;
    const decision = await this.permissions.can(ctx, "system.watcher.lifecycle", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    if (!decision.allowed) return false;
    // C-002 checks actual organization ownership and deletion, not caller-supplied scope alone.
    // Archived handoffs still need evidence so initialization can create a Paused watcher.
    return (await this.lifecycle.getLifecycle(ctx, projectId)) !== "deleted";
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
