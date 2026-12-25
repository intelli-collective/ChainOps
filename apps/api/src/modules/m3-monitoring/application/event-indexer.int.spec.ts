import { ConfigService } from "@nestjs/config";
import type { Address, BlockHash, CallContext, m1, TxHash } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { afterEach, expect, it, vi } from "vitest";
import {
  createPublicClient,
  createTestClient,
  createWalletClient,
  http,
  keccak256,
  toBytes,
  encodeAbiParameters,
  encodeEventTopics,
  parseAbi,
  type Hex,
} from "viem";
import { hardhat } from "viem/chains";
import { RpcClientFactoryStandIn } from "../../../../test/support/stand-ins/m1/rpc-client-factory.stand-in.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/ids.js";
import { demoEnvironments } from "../../../../test/support/m1/demo-release.js";
import { WatcherRuntimeService } from "./watcher-runtime.service.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { seedWatcherTarget } from "../../../../test/support/m3/watchers.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realLifecycle } from "../../../../test/support/m5/lifecycle-real.js";
import { ArtifactReadServiceStandIn } from "../../../../test/support/stand-ins/m1/artifact-read.stand-in.js";
import { RunReadServiceStandIn } from "../../../../test/support/stand-ins/m1/run-read.stand-in.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { WatchersRepository, type RecoverableWatcher } from "../infra/watchers.repository.js";
import { WatcherFailuresRepository } from "../infra/watcher-failures.repository.js";
import { EventsRepository } from "../infra/events.repository.js";
import { EventIndexerService } from "./event-indexer.service.js";
import { EventsQueryService } from "./events-query.service.js";
import { realPermissions } from "../../../../test/support/m5/permission-real.js";
import { NotificationStandIn } from "../../../../test/support/stand-ins/m5/notification.stand-in.js";
import { AlertsRepository } from "../infra/alerts.repository.js";
import { AlertRulesRepository } from "../infra/alert-rules.repository.js";
import { TransactionsRepository } from "../infra/transactions.repository.js";
import { AlertRuleSourceAdapter } from "../infra/alert-rule-source.adapter.js";
import { alertRuleRecipients, alertRules } from "../infra/tables/alert-rules.table.js";
import { alerts, alertWindows } from "../infra/tables/alerts.table.js";
import { contractTransactions } from "../infra/tables/contract-transactions.table.js";
import { AlertEvaluationService } from "./alert-evaluation.service.js";

afterEach(() => vi.restoreAllMocks());
const ctx: CallContext = {
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  actor: { kind: "user", userId: fx.user.developer.id },
  correlationId: "019ae000-0000-7000-8000-000000000c01" as CallContext["correlationId"],
};
const hash = (n: bigint) => `0x${n.toString(16).padStart(64, "0")}` as BlockHash;
const txHash = `0x${"ab".repeat(32)}` as TxHash;
async function setup(tx: Tx) {
  const fixture = await seedWatcherTarget(tx);
  const watchers = new WatchersRepository();
  const row = await watchers.createInTx(
    tx,
    {
      projectId: fixture.projectId,
      registryEntryId: fixture.entry.id,
      environmentId: fixture.environment.id,
      chainId: 11155111n,
      contractAddress: fixture.entry.address,
      startBlock: 10n,
      confirmations: 2,
      pollIntervalMs: 2000,
      lagThresholdBlocks: 10,
    },
    { organizationId: ctx.organizationId, artifactId: fixture.artifactId, contractName: "Escrow" },
    ["Released(uint256)"],
  );
  if (!row) throw new Error("Fixture watcher missing");
  const target: RecoverableWatcher = {
    watcher: row,
    context: {
      watcherId: row.id,
      organizationId: ctx.organizationId,
      artifactId: fixture.artifactId,
      contractName: "Escrow",
    },
  };
  const database = {
    withTransaction: <T>(op: (inner: Tx) => Promise<T>) =>
      tx.transaction((inner) => op(inner as Tx)),
  } as DatabaseService;
  const events = new EventsRepository();
  const artifacts = new ArtifactReadServiceStandIn();
  const notifications = new NotificationStandIn();
  // A real #206 rule: more than 0 Released events in a 1-minute UTC window.
  const addRule = async (enabled = true) => {
    const [rule] = await tx
      .insert(alertRules)
      .values({
        projectId: fixture.projectId,
        registryEntryId: fixture.entry.id,
        artifactId: fixture.artifactId,
        name: "Any release",
        severity: "critical",
        contractName: "Escrow",
        contractAddress: fixture.entry.address,
        eventSignature: "Released(uint256)",
        threshold: 0n,
        windowMinutes: 1,
        enabled,
        defaultRecipients: false,
        createdByUserId: fx.user.pm.id,
      })
      .returning();
    await tx.insert(alertRuleRecipients).values({ ruleId: rule!.id, userId: fx.user.developer.id });
    return rule!;
  };
  // ADR-023 r6: a Transaction rule gates collection; no eventSignature, counts failed tx only.
  const addTransactionRule = async (enabled = true) => {
    const [rule] = await tx
      .insert(alertRules)
      .values({
        projectId: fixture.projectId,
        registryEntryId: fixture.entry.id,
        artifactId: fixture.artifactId,
        name: "Too many failed calls",
        type: "transaction",
        severity: "critical",
        contractName: "Escrow",
        contractAddress: fixture.entry.address,
        eventSignature: null,
        threshold: 0n,
        windowMinutes: 1,
        enabled,
        defaultRecipients: false,
        createdByUserId: fx.user.pm.id,
      })
      .returning();
    await tx.insert(alertRuleRecipients).values({ ruleId: rule!.id, userId: fx.user.developer.id });
    return rule!;
  };
  const makeIndexer = () =>
    new EventIndexerService(
      database,
      events,
      watchers,
      new AlertRulesRepository(),
      new TransactionsRepository(),
      new ConfigService({ CHAINOPS_WATCHER_CHECKPOINT_MAX_MINUTES: 1 }),
      artifacts,
      realLifecycle(tx),
      new AlertEvaluationService(
        new AlertsRepository(),
        new TransactionsRepository(),
        new AlertRuleSourceAdapter(new AlertRulesRepository()),
        notifications,
        realLifecycle(tx),
      ),
    );
  const query = new EventsQueryService(
    database,
    events,
    realPermissions(tx),
    artifacts,
    new RunReadServiceStandIn(),
  );
  const abi = parseAbi(["event Released(uint256 amount)"]);
  const log: m1.RpcLog = {
    address: row.contractAddress,
    topics: encodeEventTopics({ abi, eventName: "Released" }) as m1.RpcLog["topics"],
    data: encodeAbiParameters([{ type: "uint256" }], [2n ** 100n]),
    blockNumber: 10n,
    blockHash: hash(10n),
    transactionHash: txHash,
    logIndex: 0n,
  };
  const getLogs = vi.fn(({ fromBlock, toBlock }: { fromBlock: bigint; toBlock: bigint }) =>
    Promise.resolve(log.blockNumber >= fromBlock && log.blockNumber <= toBlock ? [log] : []),
  );
  const client = {
    getLogs,
    getBlock: vi.fn((number: bigint) =>
      Promise.resolve({
        number,
        hash: hash(number),
        parentHash: hash(number - 1n),
        timestamp: 1700000000n + number,
        transactions: number === 10n ? [{ hash: txHash }] : [],
      }),
    ),
    getTransactionReceipt: vi.fn(() => Promise.resolve(null)),
  } as unknown as m1.MonitorRpcClient;
  const fresh = async () => (await watchers.findInTx(tx, row.projectId, row.id))!;
  const failures = new WatcherFailuresRepository();
  return {
    row,
    target,
    events,
    makeIndexer,
    query,
    getLogs,
    client,
    fresh,
    log,
    database,
    watchers,
    failures,
    notifications,
    addRule,
    addTransactionRule,
  };
}

async function indexThrough(
  test: Awaited<ReturnType<typeof setup>>,
  indexer: EventIndexerService,
  head: bigint,
) {
  const confirmed = head - BigInt(test.row.confirmations) + 1n;
  for (let attempt = 0; attempt < 30; attempt++) {
    const position = await indexer.index(ctx, test.target, await test.fresh(), test.client, head);
    if (position >= confirmed) return;
  }
  throw new Error("Watcher did not catch up within 30 polls");
}

it.skipIf(!process.env.CHAINOPS_LOCAL_RPC_URL)(
  "[AC-M3.2.F01-01] Local Hardhat events survive a watcher host restart without gaps or duplicates",
  async () =>
    withRollbackTx(async (tx) => {
      const rpcUrl = process.env.CHAINOPS_LOCAL_RPC_URL!;
      const chain = createPublicClient({ chain: hardhat, transport: http(rpcUrl) });
      expect(await chain.getChainId()).toBe(31337);
      const wallet = createWalletClient({
        chain: hardhat,
        transport: http(rpcUrl),
        account: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      });
      // Test-only EVM emitter: every call logs Released(uint256) with amount=42. No external compiler or key.
      const runtimeCode = `602a6000527f${keccak256(toBytes("Released(uint256)")).slice(2)}60206000a100`;
      const deployment = await wallet.sendTransaction({
        data: `0x602c600c600039602c6000f3${runtimeCode}` as Hex,
      });
      const receipt = await chain.waitForTransactionReceipt({ hash: deployment });
      if (!receipt.contractAddress) throw new Error("Test emitter was not deployed");
      const t = await setup(tx);
      await tx.execute(sql`update monitor.watchers set contract_address=${receipt.contractAddress.toLowerCase()}, chain_id=31337,
    environment_id=${demoEnvironments.local.id}, start_block=${receipt.blockNumber}, confirmations=1 where id=${t.row.id}`);
      const hardhatFactory = new RpcClientFactoryStandIn({ hardhatUrl: rpcUrl });
      // The persisted demo fixture and RPC stand-in use different Local environment IDs.
      const factory: m1.RpcClientFactory = {
        clientFor: (context, _environmentId, purpose) =>
          hardhatFactory.clientFor(context, m1Ids.localEnvironment, purpose),
      };
      const hosts: WatcherRuntimeService[] = [];
      const start = async () => {
        const row = await t.fresh();
        const host = new WatcherRuntimeService(
          t.database,
          t.watchers,
          new ConfigService({ CHAINOPS_WATCHERS_ENABLED: true }),
          factory,
          realPermissions(tx),
          realLifecycle(tx),
          t.makeIndexer(),
          t.failures,
        );
        hosts.push(host);
        host.start({ ...t.target, watcher: { ...row, pollIntervalMs: 100 } });
        return host;
      };
      try {
        const first = await start();
        await wallet.sendTransaction({ to: receipt.contractAddress, data: "0x" });
        await vi.waitFor(
          async () => expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(1),
          { timeout: 15000, interval: 100 },
        );
        expect(
          (
            await t.query.get(
              ctx,
              t.row.projectId,
              (await t.query.list(ctx, t.row.projectId, 10)).items[0]!.id,
            )
          ).decodedParameters,
        ).toEqual({ amount: "42" });
        await first.onApplicationShutdown();
        await start();
        await wallet.sendTransaction({ to: receipt.contractAddress, data: "0x" });
        await vi.waitFor(
          async () => expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(2),
          { timeout: 15000, interval: 100 },
        );
        expect(
          new Set((await t.query.list(ctx, t.row.projectId, 10)).items.map((item) => item.txHash))
            .size,
        ).toBe(2);
      } finally {
        await Promise.all(hosts.map((host) => host.onApplicationShutdown()));
      }
    }),
  45000,
);

it("[AC-M3.2.F01-01] atomically indexes confirmed logs and restart neither loses nor duplicates them", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect((await t.fresh()).lastIndexedBlock).toBe(11n);
    const page = await t.query.list(ctx, t.row.projectId, 10);
    expect(page.items).toHaveLength(1);
    const detail = await t.query.get(ctx, t.row.projectId, page.items[0]!.id);
    expect(detail.decodedParameters).toEqual({ amount: (2n ** 100n).toString() });
    expect(detail.rawLog.logIndex).toBe("0");
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(1);
  }));
it("[AC-M3.2.F01-01] a crash after insertion rolls back events and checkpoint, then safely replays", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const original = t.events.commitInTx.bind(t.events);
    vi.spyOn(t.events, "commitInTx").mockImplementationOnce(async (...args) => {
      await original(...args);
      throw new Error("Simulated crash");
    });
    const indexer = t.makeIndexer();
    await expect(indexer.index(ctx, t.target, await t.fresh(), t.client, 12n)).rejects.toThrow(
      "Simulated crash",
    );
    expect((await t.fresh()).lastIndexedBlock).toBeNull();
    expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(0);
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(1);
  }));
it("[AC-M3.2.F01-01] caps each Sepolia catch-up poll at 10 blocks", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const indexer = t.makeIndexer();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 10n);
    expect(t.getLogs).not.toHaveBeenCalled();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 5000n);
    expect(t.getLogs).toHaveBeenCalledTimes(1);
    expect(t.getLogs).toHaveBeenCalledWith(
      expect.objectContaining({ fromBlock: 10n, toBlock: 19n }),
    );
  }));
it("[AC-M3.2.F01-01] empty progress remains in memory and flushes at the configured deadline", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    t.getLogs.mockResolvedValue([]);
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    const indexer = t.makeIndexer();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect((await t.fresh()).lastIndexedBlock).toBeNull();
    clock.mockReturnValue(62000);
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect((await t.fresh()).lastIndexedBlock).toBe(11n);
  }));
it("[AC-M3.2.F01-01] pausing while RPC is in flight prevents events and checkpoint writes", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const original = t.getLogs.getMockImplementation()!;
    t.getLogs.mockImplementationOnce(async (filter) => {
      await tx.execute(
        sql`update monitor.watchers set state='paused', pause_reason='user' where id=${t.row.id}`,
      );
      return original(filter);
    });
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect((await t.fresh()).lastIndexedBlock).toBeNull();
    expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(0);
  }));
it("[AC-M3.2.F01-01] event reads enforce tenant access and mark invalidated evidence without deleting it", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    const id = (await t.query.list(ctx, t.row.projectId, 10)).items[0]!.id;
    const outsider = { ...ctx, actor: { kind: "user" as const, userId: fx.user.member.id } };
    await expect(t.query.list(outsider, t.row.projectId, 10)).rejects.toBeDefined();
    await expect(t.query.get(outsider, t.row.projectId, id)).rejects.toBeDefined();
    await expect(t.query.list(ctx, t.row.projectId, 10, "invalid")).rejects.toMatchObject({
      code: "PLATFORM_VALIDATION_FAILED",
    });
    await tx.execute(
      sql`update monitor.contract_events set is_invalidated=true, invalidated_at=now() where id=${id}`,
    );
    expect((await t.query.get(ctx, t.row.projectId, id)).isInvalidated).toBe(true);
  }));

it("[AC-M3.2.F01-01] an archived project refuses event and checkpoint writes", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await tx.execute(
      sql`update platform.projects set archived_at=now() where id=${t.row.projectId}`,
    );
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect((await t.fresh()).lastIndexedBlock).toBeNull();
    expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(0);
  }));

/** Replaces blocks from `from` upward with a fork; the Released log moves with them. */
function fork(t: Awaited<ReturnType<typeof setup>>, from: bigint, logBlock = 10n) {
  const forked = (n: bigint) => (n >= from ? hash(n + 1000n) : hash(n));
  const newTx = `0x${"cd".repeat(32)}` as TxHash;
  vi.spyOn(t.client, "getBlock").mockImplementation((number: bigint) =>
    Promise.resolve({
      number,
      hash: forked(number),
      parentHash: forked(number - 1n),
      timestamp: 1700000000n + number,
      transactions: (number === logBlock
        ? [{ hash: logBlock >= from ? newTx : txHash }]
        : []) as unknown as m1.RpcTransaction[],
    }),
  );
  t.getLogs.mockImplementation(({ fromBlock, toBlock }) =>
    Promise.resolve(
      logBlock >= fromBlock && logBlock <= toBlock
        ? [
            {
              ...t.log,
              blockNumber: logBlock,
              blockHash: forked(logBlock),
              transactionHash: logBlock >= from ? newTx : txHash,
            },
          ]
        : [],
    ),
  );
}
const valid = async (tx: Tx) =>
  (
    await tx.execute<{ block_hash: string; is_invalidated: boolean }>(
      sql`select block_hash, is_invalidated from monitor.contract_events order by is_invalidated desc`,
    )
  ).rows;

it("[AC-M3.2.F03-01] a reorg invalidates replaced events, rewinds, and re-indexes the new event once", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const indexer = t.makeIndexer();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 12n);
    fork(t, 10n);
    // Detect: block 11 changed; block 10 holds a stored event with a replaced hash.
    expect(await indexer.index(ctx, t.target, await t.fresh(), t.client, 15n)).toBe(9n);
    const rewound = await t.fresh();
    expect(rewound.lastIndexedBlock).toBeNull();
    expect(rewound.lastIndexedBlockHash).toBeNull();
    expect(await valid(tx)).toEqual([{ block_hash: hash(10n), is_invalidated: true }]);
    // Re-index: the event on the new chain appears once; old evidence is kept.
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 15n);
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 15n);
    expect(await valid(tx)).toEqual([
      { block_hash: hash(10n), is_invalidated: true },
      { block_hash: hash(1010n), is_invalidated: false },
    ]);
    expect(await t.fresh()).toMatchObject({
      lastIndexedBlock: 14n,
      lastIndexedBlockHash: hash(1014n),
    });
  }));

it("[AC-M3.2.F03-01] a reorg above the last event keeps it valid and rewinds to its block", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const indexer = t.makeIndexer();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 12n);
    fork(t, 11n);
    expect(await indexer.index(ctx, t.target, await t.fresh(), t.client, 15n)).toBe(10n);
    expect(await t.fresh()).toMatchObject({
      lastIndexedBlock: 10n,
      lastIndexedBlockHash: hash(10n),
    });
    expect(await valid(tx)).toEqual([{ block_hash: hash(10n), is_invalidated: false }]);
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 15n);
    expect(await valid(tx)).toEqual([{ block_hash: hash(10n), is_invalidated: false }]);
  }));

it("[AC-M3.2.F03-01] an archived project or paused watcher is not rewound", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    fork(t, 10n);
    await tx.execute(
      sql`update monitor.watchers set state='paused', pause_reason='user' where id=${t.row.id}`,
    );
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 15n);
    await tx.execute(
      sql`update monitor.watchers set state='active', pause_reason=null where id=${t.row.id}`,
    );
    await tx.execute(
      sql`update platform.projects set archived_at=now() where id=${t.row.projectId}`,
    );
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 15n);
    expect(await t.fresh()).toMatchObject({
      lastIndexedBlock: 11n,
      lastIndexedBlockHash: hash(11n),
    });
    expect(await valid(tx)).toEqual([{ block_hash: hash(10n), is_invalidated: false }]);
  }));

// Block n has chain time 1700000000+n; the log at block 10 falls in the window
// [1699999980, 1700000040), which closes once block 40 is confirmed.
it("[AC-M3.7.F01-01] a confirmed matching event raises one alert and one notification", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const rule = await t.addRule();
    await indexThrough(t, t.makeIndexer(), 42n);
    const raised = await tx.select().from(alerts);
    expect(raised).toHaveLength(1);
    expect(raised[0]).toMatchObject({ ruleId: rule.id, state: "open", occurrences: 1n });
    const sent = t.notifications.publishedOf("alert.triggered");
    expect(sent).toHaveLength(1);
    expect(sent[0]!.hints.namedRecipientUserIds).toEqual([fx.user.developer.id]);
    // Restart and re-index the same chain: nothing new is raised or sent.
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 42n);
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 45n);
    expect(await tx.select().from(alerts)).toHaveLength(1);
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(1);
  }));

it("[AC-M3.7.F01-01] an open window raises its alert on a later empty poll, not before", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.addRule();
    const indexer = t.makeIndexer();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect(await tx.select().from(alerts)).toHaveLength(0);
    expect(t.notifications.published).toHaveLength(0);
    // Later blocks carry no logs and the checkpoint is not flushed, yet the window closes.
    await indexThrough(t, indexer, 42n);
    expect((await t.fresh()).lastIndexedBlock).toBe(11n);
    expect(await tx.select().from(alerts)).toHaveLength(1);
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(1);
  }));

it("[AC-M3.7.F01-03] a disabled rule raises nothing while events are still indexed", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.addRule(false);
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 42n);
    expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(1);
    expect(await tx.select().from(alerts)).toHaveLength(0);
    expect(t.notifications.published).toHaveLength(0);
  }));

it("[#252] a confirmed failed transaction is collected once a Transaction rule is enabled", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.addTransactionRule();
    const failedTx = {
      hash: txHash,
      from: `0x${"34".repeat(20)}` as Address,
      to: t.row.contractAddress,
      nonce: 0n,
      input: "0x" as Hex,
      valueWei: 0n,
      blockNumber: 10n,
    };
    vi.spyOn(t.client, "getBlock").mockImplementation((number: bigint) =>
      Promise.resolve({
        number,
        hash: hash(number),
        parentHash: hash(number - 1n),
        timestamp: 1700000000n + number,
        transactions: number === 10n ? [failedTx] : [],
      }),
    );
    const receipt = vi.spyOn(t.client, "getTransactionReceipt").mockResolvedValue({
      status: "reverted",
    } as unknown as m1.RpcReceipt);
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    const rows = await tx.select().from(contractTransactions);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ txHash, status: "reverted", blockNumber: 10n });
    expect(receipt).toHaveBeenCalledTimes(1);
    // Restart and re-index the same chain: no duplicate row (insertManyInTx dedups).
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect(await tx.select().from(contractTransactions)).toHaveLength(1);
  }));

it("[#252] with no enabled Transaction rule, transactions are never read or collected", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const failedTx = {
      hash: txHash,
      from: `0x${"34".repeat(20)}` as Address,
      to: t.row.contractAddress,
      nonce: 0n,
      input: "0x" as Hex,
      valueWei: 0n,
      blockNumber: 10n,
    };
    vi.spyOn(t.client, "getBlock").mockImplementation((number: bigint) =>
      Promise.resolve({
        number,
        hash: hash(number),
        parentHash: hash(number - 1n),
        timestamp: 1700000000n + number,
        transactions: number === 10n ? [failedTx] : [],
      }),
    );
    const receipt = vi.spyOn(t.client, "getTransactionReceipt");
    await t.makeIndexer().index(ctx, t.target, await t.fresh(), t.client, 12n);
    expect(await tx.select().from(contractTransactions)).toHaveLength(0);
    expect(receipt).not.toHaveBeenCalled();
  }));

it.skipIf(!process.env.CHAINOPS_LOCAL_RPC_URL)(
  "[AC-M3.7.F01-01] a Local Hardhat event raises one alert and one notification through the watcher",
  async () =>
    withRollbackTx(async (tx) => {
      const rpcUrl = process.env.CHAINOPS_LOCAL_RPC_URL!;
      const chain = createPublicClient({ chain: hardhat, transport: http(rpcUrl) });
      const wallet = createWalletClient({
        chain: hardhat,
        transport: http(rpcUrl),
        account: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      });
      // Same test-only emitter as above: every call logs Released(uint256) with amount=42.
      const runtimeCode = `602a6000527f${keccak256(toBytes("Released(uint256)")).slice(2)}60206000a100`;
      const receipt = await chain.waitForTransactionReceipt({
        hash: await wallet.sendTransaction({
          data: `0x602c600c600039602c6000f3${runtimeCode}` as Hex,
        }),
      });
      if (!receipt.contractAddress) throw new Error("Test emitter was not deployed");
      const t = await setup(tx);
      await tx.execute(sql`update monitor.watchers set contract_address=${receipt.contractAddress.toLowerCase()}, chain_id=31337,
    environment_id=${demoEnvironments.local.id}, start_block=${receipt.blockNumber}, confirmations=1 where id=${t.row.id}`);
      await t.addRule();
      const hardhatFactory = new RpcClientFactoryStandIn({ hardhatUrl: rpcUrl });
      const factory: m1.RpcClientFactory = {
        clientFor: (context, _environmentId, purpose) =>
          hardhatFactory.clientFor(context, m1Ids.localEnvironment, purpose),
      };
      const host = new WatcherRuntimeService(
        t.database,
        t.watchers,
        new ConfigService({ CHAINOPS_WATCHERS_ENABLED: true }),
        factory,
        realPermissions(tx),
        realLifecycle(tx),
        t.makeIndexer(),
        t.failures,
      );
      host.start({ ...t.target, watcher: { ...(await t.fresh()), pollIntervalMs: 100 } });
      try {
        await wallet.sendTransaction({ to: receipt.contractAddress, data: "0x" });
        await vi.waitFor(
          async () => expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(1),
          { timeout: 15000, interval: 100 },
        );
        expect(await tx.select().from(alerts)).toHaveLength(0);
        // Move chain time past the 1-minute window; only confirmed chain time closes it.
        await chain.request({ method: "evm_increaseTime" as never, params: [120] as never });
        await chain.request({ method: "evm_mine" as never });
        await chain.request({ method: "evm_mine" as never });
        await vi.waitFor(async () => expect(await tx.select().from(alerts)).toHaveLength(1), {
          timeout: 15000,
          interval: 100,
        });
        await chain.request({ method: "evm_mine" as never });
        await new Promise((resolve) => setTimeout(resolve, 500));
        expect(await tx.select().from(alerts)).toHaveLength(1);
        expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(1);
      } finally {
        await host.onApplicationShutdown();
      }
    }),
  45000,
);

it("[AC-M3.2.F03-01] a reorg takes back the alert window: occurrences drop, state and notification stay", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.addRule();
    const indexer = t.makeIndexer();
    await indexThrough(t, indexer, 42n);
    expect((await tx.select().from(alerts))[0]).toMatchObject({ occurrences: 1n });
    // The Released log moves to block 70, a later 1-minute window.
    fork(t, 10n, 70n);
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 42n);
    const [taken] = await tx.select().from(alerts);
    expect(taken).toMatchObject({ state: "open", occurrences: 0n });
    expect((await tx.select().from(alertWindows))[0]!.invalidatedAt).toBeInstanceOf(Date);
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(1);
    // Re-indexing the new chain counts the new window on the same open alert, silently.
    await indexThrough(t, indexer, 200n);
    expect(await tx.select().from(alerts)).toEqual([
      expect.objectContaining({ id: taken!.id, state: "open", occurrences: 1n }),
    ]);
    expect(await tx.select().from(alertWindows)).toHaveLength(2);
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(1);
  }));

it("[AC-M3.2.F03-01] the same window counts again when the replaced event is re-indexed", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    await t.addRule();
    const indexer = t.makeIndexer();
    await indexThrough(t, indexer, 42n);
    fork(t, 10n);
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 42n);
    expect((await tx.select().from(alerts))[0]).toMatchObject({ occurrences: 0n });
    await indexThrough(t, indexer, 42n);
    expect((await tx.select().from(alerts))[0]).toMatchObject({ state: "open", occurrences: 1n });
    expect(await tx.select().from(alertWindows)).toEqual([
      expect.objectContaining({ invalidatedAt: null, observedCount: 1n }),
    ]);
    expect(t.notifications.publishedOf("alert.triggered")).toHaveLength(1);
  }));

it.skipIf(!process.env.CHAINOPS_LOCAL_RPC_URL)(
  "[AC-M3.2.F03-01] a simulated Local Hardhat reorg invalidates the old event and indexes the new one once",
  async () =>
    withRollbackTx(async (tx) => {
      const rpcUrl = process.env.CHAINOPS_LOCAL_RPC_URL!;
      const chain = createPublicClient({ chain: hardhat, transport: http(rpcUrl) });
      const node = createTestClient({ chain: hardhat, mode: "hardhat", transport: http(rpcUrl) });
      const wallet = createWalletClient({
        chain: hardhat,
        transport: http(rpcUrl),
        account: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      });
      // Same test-only emitter as above: every call logs Released(uint256) with amount=42.
      const runtimeCode = `602a6000527f${keccak256(toBytes("Released(uint256)")).slice(2)}60206000a100`;
      const deployment = await wallet.sendTransaction({
        data: `0x602c600c600039602c6000f3${runtimeCode}` as Hex,
      });
      const receipt = await chain.waitForTransactionReceipt({ hash: deployment });
      const emitter = receipt.contractAddress!;
      const t = await setup(tx);
      await tx.execute(sql`update monitor.watchers set contract_address=${emitter.toLowerCase()}, chain_id=31337,
    environment_id=${demoEnvironments.local.id}, start_block=${receipt.blockNumber}, confirmations=1 where id=${t.row.id}`);
      const rpc = await new RpcClientFactoryStandIn({ hardhatUrl: rpcUrl }).clientFor(
        ctx,
        m1Ids.localEnvironment,
        "monitor",
      );
      if (!rpc.ok) throw new Error("Local RPC unavailable");
      const indexer = t.makeIndexer();
      const target = { ...t.target, watcher: await t.fresh() };
      const poll = async () =>
        indexer.index(ctx, target, await t.fresh(), rpc.value, await chain.getBlockNumber());
      const rows = async () =>
        (
          await tx.execute<{ block_hash: string; is_invalidated: boolean }>(
            sql`select block_hash, is_invalidated from monitor.contract_events where watcher_id=${t.row.id} order by is_invalidated desc`,
          )
        ).rows;
      const snapshot = await node.snapshot();
      try {
        const first = await chain.waitForTransactionReceipt({
          hash: await wallet.sendTransaction({ to: emitter, data: "0x" }),
        });
        await node.mine({ blocks: 2 });
        await poll();
        expect(await rows()).toEqual([{ block_hash: first.blockHash, is_invalidated: false }]);
        // Reorganize: drop the emitting block, mine an empty block, then emit again higher.
        await node.revert({ id: snapshot });
        await node.mine({ blocks: 1 });
        const second = await chain.waitForTransactionReceipt({
          hash: await wallet.sendTransaction({ to: emitter, data: "0x" }),
        });
        await node.mine({ blocks: 2 });
        expect(second.blockHash).not.toBe(first.blockHash);
        await poll(); // detects the changed checkpoint and rewinds
        await poll(); // re-indexes the new chain
        await poll(); // nothing new
        expect(await rows()).toEqual([
          { block_hash: first.blockHash, is_invalidated: true },
          { block_hash: second.blockHash, is_invalidated: false },
        ]);
        expect((await t.fresh()).lastIndexedBlockHash).toBe(
          (await chain.getBlock({ blockNumber: (await t.fresh()).lastIndexedBlock! })).hash,
        );
      } finally {
        await node.revert({ id: snapshot });
      }
    }),
  45000,
);
