import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { m1, m5, type BackfillSubscriptionPayload, type BlockHash } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { EventsRepository, type EventInsert } from "../infra/events.repository.js";
import { WatchersRepository } from "../infra/watchers.repository.js";
import { WatcherRuntimeService } from "../application/watcher-runtime.service.js";
import { decodeLog } from "../domain/event-decode.js";
import { logRangeEnd } from "../domain/log-range.js";

/**
 * One-time historical re-scan for a (re-)enabled subscription (LATER-M3-007). Never advances
 * `lastIndexedBlock`: the main indexer loop owns the checkpoint exclusively. Inserts are
 * `onConflictDoNothing`, so re-running after a repeated toggle is always safe.
 */
@Injectable()
export class BackfillSubscriptionHandler implements OnModuleInit {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m1.RPC_CLIENT_FACTORY) private readonly rpc: m1.RpcClientFactory,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    private readonly database: DatabaseService,
    private readonly watchers: WatchersRepository,
    private readonly events: EventsRepository,
    private readonly runtime: WatcherRuntimeService,
  ) {}

  onModuleInit() {
    if (!this.runtime.enabled) return;
    this.queue.register("m3.backfill-subscription", (job) => this.run(job.data));
  }

  async run(payload: BackfillSubscriptionPayload) {
    const ctx = await this.permissions.forJob(payload, "system.watcher.run");
    if ((await this.lifecycle.getLifecycle(ctx, payload.projectId)) !== "active") return;
    const row = await this.database.withTransaction((tx) =>
      this.watchers.findInTx(tx, payload.projectId, payload.watcherId),
    );
    if (!row || row.state === "paused" || row.state === "error") return;
    const subscriptions = await this.database.withTransaction((tx) =>
      this.watchers.subscriptionsInTx(tx, payload.watcherId),
    );
    const subscription = subscriptions.find((item) => item.signature === payload.eventSignature);
    if (!subscription?.enabled) return;
    const context = await this.database.withTransaction((tx) =>
      this.watchers.contextInTx(tx, payload.watcherId),
    );
    if (!context) return;
    const to = row.lastIndexedBlock;
    if (to === null || to < row.startBlock) return;
    const [artifact, client] = await Promise.all([
      this.artifacts.get(ctx, context.artifactId),
      this.rpc.clientFor(ctx, row.environmentId, "monitor"),
    ]);
    if (!artifact.ok || !client.ok) return;
    let cursor = row.startBlock;
    while (cursor <= to) {
      const chunkTo = logRangeEnd(cursor, to, row.chainId);
      const logs = await client.value.getLogs({
        address: row.contractAddress,
        fromBlock: cursor,
        toBlock: chunkTo,
      });
      const blocks = new Map<bigint, m1.RpcBlock>();
      const inserts: EventInsert[] = [];
      for (const log of logs) {
        if (log.address.toLowerCase() !== row.contractAddress.toLowerCase()) continue;
        let block = blocks.get(log.blockNumber);
        if (!block) {
          const fetched = await client.value.getBlock(log.blockNumber, true);
          if (!fetched || fetched.hash !== log.blockHash) continue;
          block = fetched;
          blocks.set(log.blockNumber, block);
        }
        const transactionIndex = block.transactions.findIndex(
          (transaction) => transaction.hash === log.transactionHash,
        );
        if (transactionIndex < 0) continue;
        const decoded = decodeLog(artifact.value.abi, log);
        if (decoded.eventSignature !== payload.eventSignature) continue;
        inserts.push({
          watcherId: row.id,
          ...decoded,
          txHash: log.transactionHash.toLowerCase() as typeof log.transactionHash,
          blockNumber: log.blockNumber,
          blockHash: log.blockHash.toLowerCase() as BlockHash,
          logIndex: log.logIndex,
          transactionIndex: BigInt(transactionIndex),
          blockTime: new Date(Number(block.timestamp) * 1000),
          rawLog: {
            address: log.address,
            topics: [...log.topics],
            data: log.data,
            blockNumber: log.blockNumber.toString(),
            blockHash: log.blockHash,
            transactionHash: log.transactionHash,
            logIndex: log.logIndex.toString(),
            transactionIndex: String(transactionIndex),
          },
        });
      }
      if (inserts.length)
        await this.database.withTransaction((tx) => this.events.backfillInTx(tx, inserts));
      cursor = chunkTo + 1n;
    }
  }
}
