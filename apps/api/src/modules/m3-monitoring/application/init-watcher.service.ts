import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  m1,
  m2,
  m5,
  REQUIRED_CONFIRMATIONS,
  type CallContext,
  type InitWatcherPayload,
  type WatcherId,
} from "@chainops/contracts";
import { toEventSignature, type AbiEvent } from "viem";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { WatchersRepository } from "../infra/watchers.repository.js";

@Injectable()
export class InitWatcherService {
  constructor(
    private readonly database: DatabaseService,
    private readonly watchers: WatchersRepository,
    private readonly config: ConfigService,
    @Inject(m1.ENVIRONMENT_READ_SERVICE) private readonly environments: m1.EnvironmentReadService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m2.REGISTRY_READ_SERVICE) private readonly registry: m2.RegistryReadService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
  ) {}

  async initialize(ctx: CallContext, payload: InitWatcherPayload): Promise<WatcherId> {
    // Every provider read happens outside the write transaction (BE-12).
    const [environment, artifact, release] = await Promise.all([
      this.environments.getDescriptor(ctx, payload.environmentId),
      this.artifacts.get(ctx, payload.artifactId),
      this.registry.getReleaseEvidence(ctx, payload.registryEntryId),
    ]);
    if (!environment.ok) throw toProblem(environment.error);
    if (!artifact.ok) throw toProblem(artifact.error);
    if (!release.ok) throw toProblem(release.error);
    const env = environment.value;
    const target = release.value;
    if (
      ctx.projectId !== payload.projectId ||
      env.projectId !== payload.projectId ||
      env.chainId !== payload.chainId ||
      artifact.value.ref.runId !== target.runId ||
      artifact.value.ref.artifactId !== payload.artifactId ||
      target.registryEntryId !== payload.registryEntryId ||
      target.environmentId !== env.id ||
      target.artifactId !== payload.artifactId ||
      target.deploymentAttemptId !== payload.deploymentAttemptId ||
      target.contractAddress !== payload.contractAddress ||
      target.deployBlockNumber !== BigInt(payload.deployBlockNumber) ||
      target.network !== env.network
    ) {
      throw new NonRetryableJobError(
        "PLATFORM_VALIDATION_FAILED",
        "Watcher handoff references do not match.",
      );
    }
    const signatures = [
      ...new Set(
        artifact.value.abi
          .filter((item) => item.type === "event")
          .map((item) => toEventSignature(item as AbiEvent)),
      ),
    ];
    return this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, payload.projectId);
      if (!active.ok && active.error.code !== "M5_PROJECT_ARCHIVED") throw toProblem(active.error);
      // A delayed handoff must preserve invalidation, including across archive/restore (ADR-023 §3).
      const pauseReason =
        target.lifecycle !== "active" ? target.lifecycle : active.ok ? null : "project_archived";
      const row = await this.watchers.createInTx(
        tx,
        {
          projectId: payload.projectId,
          registryEntryId: payload.registryEntryId,
          environmentId: payload.environmentId,
          chainId: BigInt(payload.chainId),
          contractAddress: payload.contractAddress,
          startBlock: BigInt(payload.deployBlockNumber),
          confirmations: Math.max(env.confirmations, Number(REQUIRED_CONFIRMATIONS[env.network])),
          pollIntervalMs:
            this.config.getOrThrow<number>(
              env.network === "local_hardhat"
                ? "CHAINOPS_WATCHER_POLL_LOCAL_SECONDS"
                : "CHAINOPS_WATCHER_POLL_SEPOLIA_SECONDS",
            ) * 1000,
          lagThresholdBlocks: env.network === "local_hardhat" ? 5 : 10,
          state: pauseReason === null ? "starting" : "paused",
          pauseReason,
        },
        {
          organizationId: ctx.organizationId,
          artifactId: payload.artifactId,
          contractName: artifact.value.ref.contractName,
        },
        signatures,
      );
      if (!row) {
        const existing = (
          await this.watchers.forRegistryInTx(tx, payload.projectId, [payload.registryEntryId])
        )[0];
        if (!existing)
          throw new NonRetryableJobError(
            "PLATFORM_VALIDATION_FAILED",
            "Watcher target belongs to another project.",
          );
        return existing.id;
      }
      await this.audit.recordInTx(tx, ctx, {
        action: "m3.watcher.added",
        resource: { type: "watcher", id: row.id },
        organizationId: ctx.organizationId,
        projectId: payload.projectId,
        operationKey: `watcher:${payload.registryEntryId}`,
        detailsSchemaVersion: 1,
        details: {
          watcherId: row.id,
          registryEntryId: row.registryEntryId,
          network: env.network,
          contractAddress: row.contractAddress,
          source: "deployment_handoff",
        },
      });
      return row.id;
    });
  }
}
