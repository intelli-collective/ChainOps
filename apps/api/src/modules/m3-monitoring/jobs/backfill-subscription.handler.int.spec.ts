import { eq, sql } from "drizzle-orm";
import { expect, it, vi } from "vitest";
import { encodeAbiParameters, encodeEventTopics, parseAbi } from "viem";
import type {
  BackfillSubscriptionPayload,
  BlockHash,
  CallContext,
  CorrelationId,
  m1,
  m5,
  TxHash,
} from "@chainops/contracts";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { seedWatcherTarget } from "../../../../test/support/m3/watchers.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { ArtifactReadServiceStandIn } from "../../../../test/support/stand-ins/m1/artifact-read.stand-in.js";
import {
  escrowArtifactRef,
  mockArtifactRef,
} from "../../../../test/support/stand-ins/m1/run-read.stand-in.js";
import { ProjectLifecycleStandIn } from "../../../../test/support/stand-ins/m5/project-lifecycle.stand-in.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { WatchersRepository } from "../infra/watchers.repository.js";
import { EventsRepository } from "../infra/events.repository.js";
import { contractEvents } from "../infra/tables/contract-events.table.js";
import { BackfillSubscriptionHandler } from "./backfill-subscription.handler.js";

const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.pm.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: "019ae000-0000-7000-8000-000000000c01" as CorrelationId,
};
const hash = (n: bigint) => `0x${n.toString(16).padStart(64, "0")}` as BlockHash;
const txHash = (n: bigint) => `0x${n.toString(16).padStart(64, "a")}` as TxHash;
const viemAbi = parseAbi([
  "event Released(uint256 amount)",
  "event TimeoutExtended(uint256 newDeadline)",
]);
const extendedAbi: ReadonlyArray<m1.AbiItem> = [
  {
    type: "event",
    name: "Released",
    inputs: [{ name: "amount", type: "uint256", indexed: false }],
    anonymous: false,
  },
  {
    type: "event",
    name: "TimeoutExtended",
    inputs: [{ name: "newDeadline", type: "uint256", indexed: false }],
    anonymous: false,
  },
];

async function setup(tx: Tx) {
  const fixture = await seedWatcherTarget(tx);
  const watchers = new WatchersRepository();
  const events = new EventsRepository();
  const row = await watchers.createInTx(
    tx,
    {
      projectId: fixture.projectId,
      registryEntryId: fixture.entry.id,
      environmentId: fixture.environment.id,
      chainId: 11155111n,
      contractAddress: fixture.entry.address,
      startBlock: 5n,
      lastIndexedBlock: 12n,
      lastIndexedBlockHash: hash(12n),
      checkpointSavedAt: new Date("2026-12-14T10:00:00.000Z"),
      confirmations: 1,
      pollIntervalMs: 2000,
      lagThresholdBlocks: 10,
    },
    { organizationId: ctx.organizationId, artifactId: fixture.artifactId, contractName: "Escrow" },
    ["Released(uint256)"],
  );
  if (!row) throw new Error("Fixture watcher missing");
  await watchers.addSubscriptionInTx(tx, row.id, "TimeoutExtended(uint256)");
  const database = {
    withTransaction: <T>(op: (inner: Tx) => Promise<T>) =>
      tx.transaction((inner) => op(inner as Tx)),
  } as DatabaseService;
  const artifacts = new ArtifactReadServiceStandIn({
    artifacts: [
      { ref: escrowArtifactRef, abi: extendedAbi, creationBytecode: "0x6080" },
      { ref: mockArtifactRef, abi: [], creationBytecode: "0x6080" },
    ],
  });
  const releasedLog: m1.RpcLog = {
    address: row.contractAddress,
    topics: encodeEventTopics({ abi: viemAbi, eventName: "Released" }) as m1.RpcLog["topics"],
    data: encodeAbiParameters([{ type: "uint256" }], [1n]),
    blockNumber: 6n,
    blockHash: hash(6n),
    transactionHash: txHash(6n),
    logIndex: 0n,
  };
  const timeoutLog: m1.RpcLog = {
    address: row.contractAddress,
    topics: encodeEventTopics({
      abi: viemAbi,
      eventName: "TimeoutExtended",
    }) as m1.RpcLog["topics"],
    data: encodeAbiParameters([{ type: "uint256" }], [2n]),
    blockNumber: 7n,
    blockHash: hash(7n),
    transactionHash: txHash(7n),
    logIndex: 0n,
  };
  const getLogs = vi.fn(({ fromBlock, toBlock }: { fromBlock: bigint; toBlock: bigint }) =>
    Promise.resolve(
      [releasedLog, timeoutLog].filter(
        (log) => log.blockNumber >= fromBlock && log.blockNumber <= toBlock,
      ),
    ),
  );
  const getBlock = vi.fn((number: bigint) =>
    Promise.resolve({
      number,
      hash: hash(number),
      parentHash: hash(number - 1n),
      timestamp: 1_700_000_000n + number,
      transactions:
        number === 6n
          ? [{ hash: releasedLog.transactionHash }]
          : number === 7n
            ? [{ hash: timeoutLog.transactionHash }]
            : [],
    }),
  );
  const client = {
    purpose: "monitor",
    environmentId: fixture.environment.id,
    getChainId: () => Promise.resolve(11155111),
    getBlockNumber: () => Promise.resolve(12n),
    getLogs,
    getBlock,
    getTransactionByHash: () => Promise.resolve(null),
    getTransactionReceipt: () => Promise.resolve(null),
  } as unknown as m1.MonitorRpcClient;
  const rpc: m1.RpcClientFactory = {
    clientFor: <P extends m1.RpcPurpose>() =>
      Promise.resolve({ ok: true as const, value: client as unknown as m1.RpcClientFor<P> }),
  };
  const permissions = { forJob: () => Promise.resolve(ctx) } as unknown as m5.PermissionService;
  const lifecycle = new ProjectLifecycleStandIn([[fixture.projectId, "active"]]);
  const handler = new BackfillSubscriptionHandler(
    { register: () => {} } as unknown as m1.QueueService,
    artifacts,
    rpc,
    permissions,
    lifecycle,
    database,
    watchers,
    events,
    {} as never,
  );
  const payload = (eventSignature: string): BackfillSubscriptionPayload => ({
    v: 1,
    actor: { kind: "user", userId: fx.user.pm.id },
    orgId: ctx.organizationId,
    projectId: fixture.projectId,
    correlationId: ctx.correlationId,
    watcherId: row.id,
    eventSignature,
  });
  const storedEvents = () =>
    tx.select().from(contractEvents).where(eq(contractEvents.watcherId, row.id));
  return { row, watchers, handler, payload, getLogs, lifecycle, storedEvents, fixture };
}

it("[AC-M3.1.F02-09] backfill inserts only the targeted signature and never touches the checkpoint", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    await test.handler.run(test.payload("TimeoutExtended(uint256)"));
    const stored = await test.storedEvents();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      eventSignature: "TimeoutExtended(uint256)",
      blockNumber: 7n,
    });
    const after = await test.watchers.findInTx(tx, test.row.projectId, test.row.id);
    expect(after?.lastIndexedBlock).toBe(12n);
    expect(after?.lastIndexedBlockHash).toBe(test.row.lastIndexedBlockHash);

    // Re-running (as a repeated/duplicate toggle would) is a no-op: still exactly one row.
    await test.handler.run(test.payload("TimeoutExtended(uint256)"));
    expect(await test.storedEvents()).toHaveLength(1);
  }));

it("[AC-M3.1.F02-09] backfill keeps Sepolia log requests within the Alchemy Free limit", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    await tx.execute(
      sql`update monitor.watchers set last_indexed_block=25 where id=${test.row.id}`,
    );
    await test.handler.run(test.payload("TimeoutExtended(uint256)"));
    expect(test.getLogs.mock.calls.map(([filter]) => [filter.fromBlock, filter.toBlock])).toEqual([
      [5n, 14n],
      [15n, 24n],
      [25n, 25n],
    ]);
    expect(await test.storedEvents()).toHaveLength(1);
  }));

it("[AC-M3.1.F02-10] backfill skips a disabled subscription", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    await test.watchers.setSubscriptionInTx(tx, test.row.id, "TimeoutExtended(uint256)", false);
    await test.handler.run(test.payload("TimeoutExtended(uint256)"));
    expect(await test.storedEvents()).toHaveLength(0);
    expect(test.getLogs).not.toHaveBeenCalled();
  }));

it("[AC-M3.1.F02-11] backfill skips an archived project", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    test.lifecycle.setLifecycle(test.fixture.projectId, "archived");
    await test.handler.run(test.payload("TimeoutExtended(uint256)"));
    expect(await test.storedEvents()).toHaveLength(0);
    expect(test.getLogs).not.toHaveBeenCalled();
  }));
