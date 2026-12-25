import { Inject, Injectable, Logger } from "@nestjs/common";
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
import { PlatformError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { EventsRepository, type EventInsert } from "../infra/events.repository.js";
import { WatchersRepository, type RecoverableWatcher } from "../infra/watchers.repository.js";
import { AlertRulesRepository } from "../infra/alert-rules.repository.js";
import {
  TransactionsRepository,
  type ContractTransactionInsert,
} from "../infra/transactions.repository.js";
import { decodeLog } from "../domain/event-decode.js";
import { decodeFunctionCall } from "../domain/tx-decode.js";
import { findReorgAnchor, REORG_MAX_DEPTH } from "../domain/reorg.js";
import { logRangeEnd } from "../domain/log-range.js";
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
  private readonly logger = new Logger(EventIndexerService.name);
  constructor(
    private readonly database: DatabaseService,
    private readonly events: EventsRepository,
    private readonly watchers: WatchersRepository,
    private readonly alertRules: AlertRulesRepository,
    private readonly transactions: TransactionsRepository,
    private readonly config: ConfigService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    private readonly alerts: AlertEvaluationService,
  ) {}

  forget(id: WatcherId) {
    this.progress.delete(id);
  }
  private async readBlock(
    client: m1.MonitorRpcClient,
    number: bigint,
    includeTransactions: boolean,
    stage: string,
  ) {
    try {
      return await client.getBlock(number, includeTransactions);
    } catch (error) {
      this.logger.warn({
        code: error instanceof PlatformError ? error.code : "M1_RPC_ERROR",
        stage,
        blockNumber: number.toString(),
      });
      throw error;
    }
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
    // ADR-023 r5.1: the checkpoint block must still be on the chain before advancing.
    if (cursor.hash && cursor.block >= 0n) {
      const checkpoint = await this.readBlock(client, cursor.block, false, "checkpoint_block");
      if (!checkpoint || checkpoint.hash !== cursor.hash)
        return this.reconcile(ctx, row, client, cursor);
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
    // One bounded range per poll preserves progress when a later RPC call fails.
    const to = logRangeEnd(from, confirmed, row.chainId);
    let logs: ReadonlyArray<m1.RpcLog>;
    try {
      logs = await client.getLogs({ address: row.contractAddress, fromBlock: from, toBlock: to });
    } catch (error) {
      this.logger.warn({
        code: error instanceof PlatformError ? error.code : "M1_RPC_ERROR",
        stage: "get_logs",
        fromBlock: from.toString(),
        toBlock: to.toString(),
        watcherId: row.id,
      });
      throw error;
    }
    const [artifact, subscriptions, collectTransactions] = await Promise.all([
      this.artifacts.get(ctx, target.context.artifactId),
      this.database.withTransaction((tx) => this.watchers.subscriptionsInTx(tx, row.id)),
      this.database.withTransaction((tx) =>
        this.alertRules.hasEnabledTransactionRuleInTx(tx, row.projectId, row.registryEntryId),
      ),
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
        block = (await this.readBlock(client, log.blockNumber, true, "event_block")) ?? undefined;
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
    // ADR-023 r6.2: every block in range is read (not just log-bearing ones) so a failed
    // transaction with no event is still caught; gated by r6.1 to avoid the extra RPC cost.
    const transactions: ContractTransactionInsert[] = [];
    if (collectTransactions) {
      for (let n = from; n <= to; n++) {
        let block = blocks.get(n);
        if (!block) {
          block = (await this.readBlock(client, n, true, "transaction_block")) ?? undefined;
          if (!block || block.number !== n) throw new Error("RPC block evidence changed");
          blocks.set(n, block);
        }
        for (const transaction of block.transactions) {
          if (!transaction.to || transaction.to.toLowerCase() !== row.contractAddress.toLowerCase())
            continue;
          const receipt = await client.getTransactionReceipt(transaction.hash);
          if (!receipt) throw new Error("Transaction receipt unavailable");
          const { functionSelector, functionName } = decodeFunctionCall(
            artifact.value.abi,
            transaction.input,
          );
          transactions.push({
            watcherId: row.id,
            txHash: transaction.hash.toLowerCase() as typeof transaction.hash,
            blockNumber: n,
            blockHash: block.hash.toLowerCase() as BlockHash,
            blockTime: new Date(Number(block.timestamp) * 1000),
            fromAddress: transaction.from,
            valueWei: transaction.valueWei,
            functionSelector,
            functionName,
            status: receipt.status,
          });
        }
      }
    }
    const end = await this.readBlock(client, to, false, "end_block");
    if (!end || end.number !== to) throw new Error("Checkpoint block unavailable");
    if (blocks.get(to) && blocks.get(to)!.hash !== end.hash)
      throw new Error("Checkpoint block changed");
    const flush =
      events.length > 0 ||
      transactions.length > 0 ||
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
        // Re-scanning this range after a crash must not duplicate rows (insertManyInTx dedups).
        await this.transactions.insertManyInTx(tx, transactions);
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

  /**
   * ADR-023 r5.2: the chain no longer holds the checkpoint. RPC reads first (BE-12), then one
   * transaction invalidates events of replaced blocks and moves the checkpoint back to the
   * last matching block, so the next poll re-indexes the range. Returns the new position.
   */
  private async reconcile(
    ctx: CallContext,
    row: RecoverableWatcher["watcher"],
    client: m1.MonitorRpcClient,
    cursor: Progress,
  ): Promise<bigint> {
    this.forget(row.id);
    const floor = row.startBlock - 1n;
    const saved = cursor.savedBlock;
    const savedHash = cursor.savedHash;
    if (saved === null || savedHash === null) return floor;
    // Only unsaved in-memory progress changed: restart from the saved checkpoint.
    const current = await this.readBlock(client, saved, false, "reorg_checkpoint");
    if (current && current.hash === savedHash) return saved;
    const lowest = saved - REORG_MAX_DEPTH;
    const stored = await this.database.withTransaction((tx) =>
      this.events.storedHashesInTx(tx, row.id, lowest > floor ? lowest : floor, saved),
    );
    const chain = new Map<bigint, BlockHash | null>();
    for (const block of stored.keys())
      chain.set(block, (await this.readBlock(client, block, false, "reorg_scan"))?.hash ?? null);
    // ASSUMPTION: a reorg deeper than 64 blocks is out of scope (ADR-023 r5.2); events below
    // the window stay valid and the checkpoint restarts at the window floor.
    const { anchor, invalidBlocks } = findReorgAnchor({ checkpoint: saved, floor, stored, chain });
    let to: { block: bigint; hash: BlockHash } | null = null;
    if (anchor > floor) {
      const block = await this.readBlock(client, anchor, false, "reorg_anchor");
      if (!block || block.number !== anchor) throw new Error("Checkpoint block unavailable");
      to = { block: anchor, hash: block.hash };
    }
    const invalid = invalidBlocks.map((block) => ({ block, hash: stored.get(block)! }));
    const done = await this.database.withTransaction(async (tx) => {
      if (!(await this.lifecycle.assertProjectActiveInTx(tx, ctx, row.projectId)).ok) return null;
      const ids = await this.events.rewindInTx(
        tx,
        row.projectId,
        row.id,
        { block: saved, hash: savedHash },
        to,
        invalid,
      );
      // Alert windows are recounted with the invalidation they depend on (R11).
      if (ids?.length) await this.alerts.reconcileTargetInTx(tx, ctx, row, ids);
      return ids;
    });
    return done === null ? saved : anchor;
  }

  /** Chain time of the last saved checkpoint; earlier windows were evaluated before. */
  private async savedTime(client: m1.MonitorRpcClient, cursor: Progress): Promise<Date> {
    if (cursor.savedBlock === null || cursor.savedBlock < 0n) return new Date(0);
    const block = await this.readBlock(client, cursor.savedBlock, false, "saved_time_block");
    if (!block || block.number !== cursor.savedBlock)
      throw new Error("Checkpoint block unavailable");
    return blockTime(block);
  }
}

const blockTime = (block: m1.RpcBlock) => new Date(Number(block.timestamp) * 1000);
