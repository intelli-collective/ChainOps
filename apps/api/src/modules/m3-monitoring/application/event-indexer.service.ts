import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  isConfirmed,
  m1,
  m5,
  type BlockHash,
  type CallContext,
  type WatcherId,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import { EventsRepository, type EventInsert } from "../infra/events.repository.js";
import { WatchersRepository, type RecoverableWatcher } from "../infra/watchers.repository.js";
import { decodeLog } from "../domain/event-decode.js";
import { AlertEvaluationService } from "./alert-evaluation.service.js";

type Progress = {
  block: bigint;
  hash: BlockHash | null;
  savedBlock: bigint | null;
  savedHash: BlockHash | null;
  flushedAt: number;
  /** Chain time through which alert windows were evaluated; null until first known. */
  evaluatedThrough: Date | null;
};
@Injectable()
export class EventIndexerService {
  private readonly progress = new Map<WatcherId, Progress>();
  constructor(
    private readonly database: DatabaseService,
    private readonly events: EventsRepository,
    private readonly watchers: WatchersRepository,
    private readonly config: ConfigService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    private readonly alerts: AlertEvaluationService,
  ) {}

  forget(id: WatcherId) {
    this.progress.delete(id);
  }
  async index(
    ctx: CallContext,
    target: RecoverableWatcher,
    row: RecoverableWatcher["watcher"],
    client: m1.MonitorRpcClient,
    head: bigint,
  ) {
    let cursor = this.progress.get(row.id);
    if (
      !cursor ||
      cursor.savedBlock !== row.lastIndexedBlock ||
      cursor.savedHash !== row.lastIndexedBlockHash
    ) {
      cursor = {
        block: row.lastIndexedBlock ?? row.startBlock - 1n,
        hash: row.lastIndexedBlockHash,
        savedBlock: row.lastIndexedBlock,
        savedHash: row.lastIndexedBlockHash,
        flushedAt: row.checkpointSavedAt?.getTime() ?? Date.now(),
        evaluatedThrough: null,
      };
      this.progress.set(row.id, cursor);
    }
    // #251 owns rewind/invalidation. A changed checkpoint must never be advanced silently.
    if (cursor.hash && cursor.block >= 0n) {
      const checkpoint = await client.getBlock(cursor.block, false);
      if (!checkpoint || checkpoint.hash !== cursor.hash)
        throw new Error("Checkpoint chain mismatch");
    }
    const confirmed = head - BigInt(row.confirmations) + 1n;
    const from = cursor.block + 1n;
    if (from > confirmed || !isConfirmed(head, from, BigInt(row.confirmations))) {
      if (
        cursor.hash &&
        cursor.block >= row.startBlock &&
        cursor.block <= confirmed &&
        cursor.savedBlock !== cursor.block &&
        Date.now() - cursor.flushedAt >=
          this.config.getOrThrow<number>("CHAINOPS_WATCHER_CHECKPOINT_MAX_MINUTES") * 60_000
      ) {
        const hash = cursor.hash;
        const saved = await this.database.withTransaction(async (tx) => {
          if (!(await this.lifecycle.assertProjectActiveInTx(tx, ctx, row.projectId)).ok)
            return false;
          return this.events.commitInTx(
            tx,
            row.projectId,
            row.id,
            cursor.savedBlock,
            cursor.block,
            hash,
            [],
          );
        });
        if (!saved) {
          this.forget(row.id);
          return row.lastIndexedBlock ?? row.startBlock - 1n;
        }
        cursor.savedBlock = cursor.block;
        cursor.savedHash = hash;
        cursor.flushedAt = Date.now();
      }
      return cursor.block;
    }
    const to = confirmed < from + 499n ? confirmed : from + 499n;
    const [logs, artifact, subscriptions] = await Promise.all([
      client.getLogs({ address: row.contractAddress, fromBlock: from, toBlock: to }),
      this.artifacts.get(ctx, target.context.artifactId),
      this.database.withTransaction((tx) => this.watchers.subscriptionsInTx(tx, row.id)),
    ]);
    if (!artifact.ok) throw toProblem(artifact.error);
    const enabled = new Set(subscriptions.filter((s) => s.enabled).map((s) => s.signature));
    const blocks = new Map<bigint, m1.RpcBlock>();
    const events: EventInsert[] = [];
    for (const log of logs) {
      if (
        log.address.toLowerCase() !== row.contractAddress.toLowerCase() ||
        log.blockNumber < from ||
        log.blockNumber > to
      )
        throw new Error("RPC returned an out-of-range log");
      let block = blocks.get(log.blockNumber);
      if (!block) {
        block = (await client.getBlock(log.blockNumber, true)) ?? undefined;
        if (!block || block.number !== log.blockNumber || block.hash !== log.blockHash)
          throw new Error("RPC block evidence changed");
        blocks.set(log.blockNumber, block);
      }
      const transactionIndex = block.transactions.findIndex(
        (tx) => tx.hash === log.transactionHash,
      );
      if (transactionIndex < 0) throw new Error("Log transaction missing from block");
      const decoded = decodeLog(artifact.value.abi, log);
      if (
        !subscriptions.some((s) => s.enabled) ||
        (decoded.eventSignature && !enabled.has(decoded.eventSignature))
      )
        continue;
      events.push({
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
    const end = await client.getBlock(to, false);
    if (!end || end.number !== to) throw new Error("Checkpoint block unavailable");
    if (blocks.get(to) && blocks.get(to)!.hash !== end.hash)
      throw new Error("Checkpoint block changed");
    const flush =
      events.length > 0 ||
      Date.now() - cursor.flushedAt >=
        this.config.getOrThrow<number>("CHAINOPS_WATCHER_CHECKPOINT_MAX_MINUTES") * 60_000;
    // Every event at or below `to` is committed once this poll ends, so its chain time
    // is a safe watermark for closing alert windows (LATER-M3-015). No RPC in the transaction.
    const through = blockTime(end);
    const since = cursor.evaluatedThrough ?? (await this.savedTime(client, cursor));
    if (flush) {
      const saved = await this.database.withTransaction(async (tx) => {
        if (!(await this.lifecycle.assertProjectActiveInTx(tx, ctx, row.projectId)).ok)
          return false;
        if (
          !(await this.events.commitInTx(
            tx,
            row.projectId,
            row.id,
            cursor.savedBlock,
            to,
            end.hash,
            events,
          ))
        )
          return false;
        // Alerts and notifications commit with the events and checkpoint (R11).
        await this.alerts.evaluateTargetInTx(tx, ctx, row, since, through);
        return true;
      });
      if (!saved) {
        this.forget(row.id);
        return row.lastIndexedBlock ?? row.startBlock - 1n;
      }
      cursor.savedBlock = to;
      cursor.savedHash = end.hash;
      cursor.flushedAt = Date.now();
    } else {
      // Empty range: windows may still close. Alert, window marker and notification
      // commit together; the in-memory checkpoint is unaffected.
      const active = await this.database.withTransaction(async (tx) => {
        if (!(await this.lifecycle.assertProjectActiveInTx(tx, ctx, row.projectId)).ok)
          return false;
        await this.alerts.evaluateTargetInTx(tx, ctx, row, since, through);
        return true;
      });
      if (!active) {
        this.forget(row.id);
        return row.lastIndexedBlock ?? row.startBlock - 1n;
      }
    }
    cursor.evaluatedThrough = through;
    cursor.block = to;
    cursor.hash = end.hash;
    return to;
  }

  /** Chain time of the last saved checkpoint; earlier windows were evaluated before. */
  private async savedTime(client: m1.MonitorRpcClient, cursor: Progress): Promise<Date> {
    if (cursor.savedBlock === null || cursor.savedBlock < 0n) return new Date(0);
    const block = await client.getBlock(cursor.savedBlock, false);
    if (!block || block.number !== cursor.savedBlock)
      throw new Error("Checkpoint block unavailable");
    return blockTime(block);
  }
}

const blockTime = (block: m1.RpcBlock) => new Date(Number(block.timestamp) * 1000);
