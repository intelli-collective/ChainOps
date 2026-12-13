// `m2.sync-registry` (ADR-025 rules 6-7). Worker handler that registers a confirmed deployment
// in `deploy.registry_entries`, supersedes any prior active entry in the family, and hands off to M3.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { type Address, type BlockNumberString, type ChainId, m1, m5 } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { DeploymentsRepository } from "../infra/deployments.repository.js";
import { RegistrySyncRepository } from "../infra/registry-sync.repository.js";

const QUEUE = "m2.sync-registry";
// Watcher jobs execute with the lifecycle component allowed by Permission-Catalogue §5.
const WATCHER_ACTOR = { kind: "system", component: "m3.watcher" } as const;

type Job = m1.JobContext<"m2.sync-registry">;

@Injectable()
export class SyncRegistryHandler implements OnModuleInit {
  constructor(
    private readonly db: DatabaseService,
    private readonly deployments: DeploymentsRepository,
    private readonly registrySync: RegistrySyncRepository,
    @Inject(m1.ENVIRONMENT_READ_SERVICE)
    private readonly environments: m1.EnvironmentReadService,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m1.RPC_CLIENT_FACTORY) private readonly rpcFactory: m1.RpcClientFactory,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
  ) {}

  onModuleInit(): void {
    this.queue.register(QUEUE, (job) => this.handle(job));
    this.queue.onDeadLetter(QUEUE, (job) => this.recover(job));
  }

  async handle(job: Job): Promise<void> {
    const ctx = await this.permissions.forJob(job.data, "system.registry.sync");

    const state = await this.db.withTransaction(async (tx) => {
      const existing = await this.registrySync.findExistingEntryByDeploymentInTx(
        tx,
        job.data.projectId,
        job.data.deploymentAttemptId,
      );
      if (existing) return null;

      const row = await this.deployments.findByProjectAndIdInTx(
        tx,
        job.data.projectId,
        job.data.deploymentAttemptId,
      );
      if (!row || row.status !== "confirmed" || row.registrySyncStatus !== "sync_pending") {
        return null;
      }

      const txRow = await this.deployments.findTransactionByDeploymentInTx(
        tx,
        row.projectId,
        row.id,
      );
      return { row, txRow };
    });

    if (state === null) return;
    const { row, txRow } = state;

    if (!txRow || txRow.blockNumber === null || txRow.blockHash === null) {
      throw new Error(`Confirmed transaction for attempt ${row.id} is missing block metadata`);
    }
    const storedReceipt = txRow.receipt as { contractAddress?: unknown } | null;
    const contractAddress =
      typeof storedReceipt?.contractAddress === "string"
        ? (storedReceipt.contractAddress as Address)
        : null;
    if (contractAddress === null) {
      throw new Error(`Confirmed transaction for attempt ${row.id} is missing contractAddress`);
    }

    const envResult = await this.environments.getDescriptor(ctx, row.environmentId);
    if (!envResult.ok) {
      throw new Error(`Failed to read environment ${row.environmentId}: ${envResult.error.code}`);
    }
    const watcherAutoStart = envResult.value.watcherAutoStart;

    // #259: never register an address with no contract code (a lagging node, or a reset local chain).
    // The read is a network call, so it runs outside any transaction (BE-12). A throw retries the job;
    // after the last retry `recover` marks the sync Failed and no registry entry exists.
    await this.assertCodeAtAddress(ctx, row.environmentId, contractAddress);

    await this.db.withTransaction(async (tx) => {
      const registered = await this.registrySync.markSyncRegisteredInTx(tx, row);
      if (!registered) return;

      const { entry, supersededEntryId } = await this.registrySync.registerEntryInTx(tx, {
        projectId: row.projectId,
        deploymentId: row.id,
        runId: row.runId,
        artifactId: row.artifactId,
        environmentId: row.environmentId,
        network: row.network,
        chainId: row.chainId,
        contractName: row.contractName,
        address: contractAddress,
        txHash: txRow.txHash,
        deployBlockNumber: txRow.blockNumber!,
        deployBlockHash: txRow.blockHash!,
      });

      if (supersededEntryId !== null) {
        await this.queue.sendInTx(
          tx,
          "m3.stop-watcher",
          {
            v: 1,
            correlationId: ctx.correlationId,
            actor: WATCHER_ACTOR,
            orgId: ctx.organizationId,
            projectId: row.projectId,
            registryEntryId: supersededEntryId,
            reason: "superseded",
          },
          { singletonKey: `stop:${supersededEntryId}:superseded` },
        );
      }

      if (watcherAutoStart) {
        await this.queue.sendInTx(
          tx,
          "m3.init-watcher",
          {
            v: 1,
            correlationId: ctx.correlationId,
            actor: WATCHER_ACTOR,
            orgId: ctx.organizationId,
            projectId: row.projectId,
            registryEntryId: entry.id,
            deploymentAttemptId: row.id,
            environmentId: row.environmentId,
            chainId: Number(row.chainId) as ChainId,
            contractAddress: entry.address,
            artifactId: row.artifactId,
            deployBlockNumber: String(entry.deployBlockNumber) as BlockNumberString,
          },
          { singletonKey: entry.id },
        );
      }
    });
  }

  private async assertCodeAtAddress(
    ctx: Awaited<ReturnType<m5.PermissionService["forJob"]>>,
    environmentId: Parameters<m1.RpcClientFactory["clientFor"]>[1],
    address: Address,
  ): Promise<void> {
    const rpc = await this.rpcFactory.clientFor(ctx, environmentId, "deploy");
    if (!rpc.ok)
      throw new Error(`No RPC client for environment ${environmentId}: ${rpc.error.code}`);
    const code = await rpc.value.getCode(address);
    if (code === "0x") {
      throw new Error(`No contract code at ${address} yet; registry entry not created`);
    }
  }

  async recover(job: m1.DeadLetterContext<"m2.sync-registry">): Promise<void> {
    await this.permissions.forJob(job.data, "system.registry.sync");
    await this.db.withTransaction((tx) =>
      this.registrySync.markSyncFailedInTx(tx, job.data.projectId, job.data.deploymentAttemptId),
    );
  }
}
