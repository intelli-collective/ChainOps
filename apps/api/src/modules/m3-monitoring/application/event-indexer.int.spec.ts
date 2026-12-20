import { ConfigService } from "@nestjs/config";
import type { BlockHash, CallContext, m1, TxHash } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { afterEach, expect, it, vi } from "vitest";
import {
  createPublicClient,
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
import { EventsRepository } from "../infra/events.repository.js";
import { EventIndexerService } from "./event-indexer.service.js";
import { EventsQueryService } from "./events-query.service.js";
import { realPermissions } from "../../../../test/support/m5/permission-real.js";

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
  const makeIndexer = () =>
    new EventIndexerService(
      database,
      events,
      watchers,
      new ConfigService({ CHAINOPS_WATCHER_CHECKPOINT_MAX_MINUTES: 1 }),
      artifacts,
      realLifecycle(tx),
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
  } as unknown as m1.MonitorRpcClient;
  const fresh = async () => (await watchers.findInTx(tx, row.projectId, row.id))!;
  return { row, target, events, makeIndexer, query, getLogs, client, fresh, database, watchers };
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
it("[AC-M3.2.F01-01] refuses unconfirmed blocks and caps each catch-up poll at 500 blocks", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const indexer = t.makeIndexer();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 10n);
    expect(t.getLogs).not.toHaveBeenCalled();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 5000n);
    expect(t.getLogs).toHaveBeenCalledWith(
      expect.objectContaining({ fromBlock: 10n, toBlock: 509n }),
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

it("[AC-M3.2.F01-01] changed checkpoint evidence fails closed without advancing", async () =>
  withRollbackTx(async (tx) => {
    const t = await setup(tx);
    const indexer = t.makeIndexer();
    await indexer.index(ctx, t.target, await t.fresh(), t.client, 12n);
    vi.spyOn(t.client, "getBlock").mockResolvedValueOnce({
      number: 11n,
      hash: hash(999n),
      parentHash: hash(10n),
      timestamp: 1700000011n,
      transactions: [],
    });
    await expect(indexer.index(ctx, t.target, await t.fresh(), t.client, 15n)).rejects.toThrow(
      "Checkpoint chain mismatch",
    );
    expect((await t.fresh()).lastIndexedBlock).toBe(11n);
    expect((await t.query.list(ctx, t.row.projectId, 10)).items).toHaveLength(1);
    expect(t.getLogs).toHaveBeenCalledTimes(1);
  }));
