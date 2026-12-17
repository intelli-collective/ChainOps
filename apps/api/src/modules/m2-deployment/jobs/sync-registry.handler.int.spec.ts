// `m2.sync-registry` against a real database, permission service, and concurrent transactions.
import {
  type Address,
  type BlockHash,
  type CorrelationId,
  type DeploymentAttemptId,
  type JobId,
  type m1,
  type m5,
  QUEUE_PAYLOAD_SCHEMAS,
  type TxHash,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import {
  openRollbackTx,
  realPermissions,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { assertDeliveredTwice } from "../../../../test/support/queue/assert-delivered-twice.js";
import {
  EnvironmentReadServiceStandIn,
  escrowArtifactRef,
  hardhatAccount0Address,
  localEnvironment,
  m1Ids,
  sepoliaEnvironment,
} from "../../../../test/support/stand-ins/m1/index.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { DeploymentsRepository } from "../infra/deployments.repository.js";
import { RegistrySyncRepository } from "../infra/registry-sync.repository.js";
import { deployments } from "../infra/tables/deployments.table.js";
import { transactions } from "../infra/tables/transactions.table.js";
import { SyncRegistryHandler } from "./sync-registry.handler.js";

const QUEUE = "m2.sync-registry";
const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = localEnvironment.walletId!;
const sepoliaWalletId = sepoliaEnvironment.walletId!;

const uniqueTxHash = (): TxHash => ("0x" + randomBytes(32).toString("hex")) as TxHash;
const uniqueAddress = (): Address => ("0x" + randomBytes(20).toString("hex")) as Address;
const blockHash = ("0x" + "bb".repeat(32)) as BlockHash;

let fixture: RollbackFixture;
let tx: Tx;

beforeEach(async () => {
  fixture = await openRollbackTx();
  tx = fixture.tx;
  await seedTenancy(tx);
  await seedRun128(tx);
  await tx.execute(sql`
    INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
    VALUES
      (${m1Ids.localEnvironment}, ${projectId}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${userId}),
      (${m1Ids.sepoliaEnvironment}, ${projectId}, 'Sepolia', 'sepolia', 11155111, 2, 'Human approval', ${userId})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
    VALUES
      (${walletId}, ${m1Ids.localEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'builtin', 'active'),
      (${sepoliaWalletId}, ${m1Ids.sepoliaEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'generated', 'active')
  `);
});

afterEach(async () => {
  await fixture.rollback();
});

async function seedConfirmedAttempt(
  t: Tx,
  overrides: Partial<typeof deployments.$inferInsert> = {},
): Promise<{ id: DeploymentAttemptId; contractAddress: Address }> {
  const id = randomUUID() as DeploymentAttemptId;
  const txHash = uniqueTxHash();
  const contractAddress = uniqueAddress();
  const environmentId = overrides.environmentId ?? m1Ids.localEnvironment;
  const chainId = overrides.chainId ?? 31337n;

  await t.insert(deployments).values({
    id,
    projectId,
    runId: m1Ids.run128,
    artifactId: escrowArtifactRef.artifactId,
    artifactSha256: escrowArtifactRef.sha256,
    environmentId,
    network: overrides.network ?? "local_hardhat",
    chainId,
    walletId: environmentId === m1Ids.sepoliaEnvironment ? sepoliaWalletId : walletId,
    walletAddress: hardhatAccount0Address,
    walletGeneration: 1,
    contractName: "Escrow",
    constructorArgs: [],
    valueWei: 0n,
    gasLimit: 600_000n,
    maxFeePerGasWei: 3_000_000_000n,
    maxPriorityFeePerGasWei: 1_000_000_000n,
    maxCostWei: 1_800_000_000_000_000n,
    requestedByUserId: userId,
    status: "confirmed",
    stage: null,
    nonce: 1n,
    rawSignedTx: "0xdeadbeef",
    txHash,
    signedAt: new Date(),
    submittedAt: new Date(),
    confirmedAt: new Date(),
    registrySyncStatus: "sync_pending",
    correlationId: "corr-sync-int",
    ...overrides,
  });

  await t.insert(transactions).values({
    deploymentId: id,
    projectId,
    environmentId,
    chainId,
    txHash,
    signerAddress: hardhatAccount0Address,
    nonce: 1n,
    blockNumber: 42n,
    blockHash,
    confirmations: 1n,
    receiptStatus: "success",
    gasUsed: 120_000n,
    effectiveGasPriceWei: 2_000_000_000n,
    feeWei: 240_000_000_000_000n,
    receipt: { contractAddress },
    receiptAt: new Date(),
  });

  return { id, contractAddress };
}

function setup(options: { watcherAutoStart?: boolean; code?: string } = {}) {
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  const deploymentsRepo = new DeploymentsRepository();
  const registrySyncRepo = new RegistrySyncRepository();
  const environments = new EnvironmentReadServiceStandIn({
    environments: [
      { ...localEnvironment, watcherAutoStart: options.watcherAutoStart ?? true },
      { ...sepoliaEnvironment, watcherAutoStart: options.watcherAutoStart ?? true },
    ],
  });
  const sent: Array<{
    queue: string;
    payload: unknown;
    options?: Parameters<m1.QueueService["sendInTx"]>[3];
  }> = [];
  const queue = {
    sendInTx: (
      _tx: unknown,
      name: string,
      payload: unknown,
      opts?: Parameters<m1.QueueService["sendInTx"]>[3],
    ) => {
      QUEUE_PAYLOAD_SCHEMAS[name as keyof typeof QUEUE_PAYLOAD_SCHEMAS].parse(payload);
      sent.push({ queue: name, payload, options: opts });
      return Promise.resolve(randomUUID() as JobId);
    },
  } as unknown as m1.QueueService;

  const handler = new SyncRegistryHandler(
    db,
    deploymentsRepo,
    registrySyncRepo,
    environments,
    queue,
    {
      clientFor: () =>
        Promise.resolve({
          ok: true,
          value: { getCode: () => Promise.resolve(options.code ?? "0x6001") },
        }),
    } as unknown as m1.RpcClientFactory,
    realPermissions(tx),
  );
  return { handler, sent };
}

const jobFor = (deploymentAttemptId: DeploymentAttemptId): m1.JobContext<typeof QUEUE> => ({
  id: randomUUID() as JobId,
  queue: QUEUE,
  retryCount: 0,
  data: {
    v: 1,
    orgId: fx.org.chainOpsTeam.id,
    projectId,
    correlationId: randomUUID() as CorrelationId,
    actor: { kind: "system", component: "m2.registry-sync" },
    deploymentAttemptId,
  },
});

async function readEntries() {
  const rows = await tx.execute(sql`
    SELECT id, deployment_id, environment_id, version, status, superseded_by_entry_id
    FROM deploy.registry_entries
    ORDER BY version ASC
  `);
  return rows.rows as Array<{
    id: string;
    deployment_id: string;
    environment_id: string;
    version: number;
    status: string;
    superseded_by_entry_id: string | null;
  }>;
}

describe("m2.sync-registry (#244)", () => {
  it("[AC-#244-01] replay: double delivery creates one registry entry and sends m3.init-watcher once", async () => {
    const { handler, sent } = setup({ watcherAutoStart: true });
    const { id } = await seedConfirmedAttempt(tx);

    await assertDeliveredTwice(
      (job) => handler.handle(job),
      jobFor(id),
      async () => ({
        entries: await readEntries(),
        sentCount: sent.length,
      }),
    );
    expect(sent).toHaveLength(1);
    expect(sent[0]?.queue).toBe("m3.init-watcher");
  });

  it("[AC-#244-04] v2 supersedes v1 and sends m3.stop-watcher + m3.init-watcher; another environment is separate family", async () => {
    const { handler, sent } = setup({ watcherAutoStart: true });
    const first = await seedConfirmedAttempt(tx);
    await handler.handle(jobFor(first.id));

    const second = await seedConfirmedAttempt(tx);
    await handler.handle(jobFor(second.id));

    const sepolia = await seedConfirmedAttempt(tx, {
      environmentId: m1Ids.sepoliaEnvironment,
      network: "sepolia",
      chainId: 11155111n,
    });
    await handler.handle(jobFor(sepolia.id));

    const entries = await readEntries();
    expect(entries).toHaveLength(3);
    const v1 = entries.find((e) => e.deployment_id === first.id)!;
    const v2 = entries.find((e) => e.deployment_id === second.id)!;
    const sep1 = entries.find((e) => e.deployment_id === sepolia.id)!;

    expect(v1).toMatchObject({ version: 1, status: "superseded", superseded_by_entry_id: v2.id });
    expect(v2).toMatchObject({ version: 2, status: "active", superseded_by_entry_id: null });
    expect(sep1).toMatchObject({ version: 1, status: "active", superseded_by_entry_id: null });

    expect(sent.map((s) => s.queue)).toEqual([
      "m3.init-watcher",
      "m3.stop-watcher",
      "m3.init-watcher",
      "m3.init-watcher",
    ]);
    expect(sent[1]).toMatchObject({
      queue: "m3.stop-watcher",
      payload: { registryEntryId: v1.id, reason: "superseded" },
      options: { singletonKey: `stop:${v1.id}:superseded` },
    });
  });

  it("[AC-#244-03] handoff job sent only when the setting is on: false sends no m3.init-watcher", async () => {
    const { handler, sent } = setup({ watcherAutoStart: false });
    const { id } = await seedConfirmedAttempt(tx);

    await handler.handle(jobFor(id));

    expect(await readEntries()).toHaveLength(1);
    expect(sent).toEqual([]);
  });

  it("[#244] archived project still registers", async () => {
    await tx.execute(sql`UPDATE platform.projects SET archived_at = now() WHERE id = ${projectId}`);
    const { handler, sent } = setup({ watcherAutoStart: true });
    const { id } = await seedConfirmedAttempt(tx);

    await handler.handle(jobFor(id));

    expect(await readEntries()).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  it("[AC-#259-06] no contract code: the job throws, no entry or job is created, and the dead letter ends Sync Failed", async () => {
    const { handler, sent } = setup({ code: "0x" });
    const { id } = await seedConfirmedAttempt(tx);

    await expect(handler.handle(jobFor(id))).rejects.toThrow(/No contract code/);
    expect(await readEntries()).toEqual([]);
    expect(sent).toEqual([]);
    const pending = await tx.execute(
      sql`SELECT registry_sync_status FROM deploy.deployments WHERE id = ${id}`,
    );
    expect(pending.rows[0]).toMatchObject({ registry_sync_status: "sync_pending" });

    await handler.recover({ ...jobFor(id), sourceJobId: randomUUID() as JobId });

    const failed = await tx.execute(
      sql`SELECT registry_sync_status FROM deploy.deployments WHERE id = ${id}`,
    );
    expect(failed.rows[0]).toMatchObject({ registry_sync_status: "sync_failed" });
    expect(await readEntries()).toEqual([]);
  });

  it("[#244] dead letter sets registrySyncStatus to sync_failed", async () => {
    const { handler } = setup();
    const { id } = await seedConfirmedAttempt(tx);

    await handler.recover({ ...jobFor(id), sourceJobId: randomUUID() as JobId });

    const rows = await tx.execute(
      sql`SELECT registry_sync_status, registry_sync_error FROM deploy.deployments WHERE id = ${id}`,
    );
    expect(rows.rows[0]).toMatchObject({
      registry_sync_status: "sync_failed",
      registry_sync_error: "Registry sync failed.",
    });
  });
});

describe("m2.sync-registry concurrent syncs (#244)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let db: DatabaseService;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    db = new DatabaseService("worker");
    await db.connect();
  }, 60_000);

  afterAll(async () => {
    vi.unstubAllEnvs();
    await db.onApplicationShutdown();
    await database.stop();
  });

  it("[AC-#244-02] version unique per family: two concurrent syncs get distinct versions", async () => {
    let id1!: DeploymentAttemptId;
    let id2!: DeploymentAttemptId;

    await db.withTransaction(async (t) => {
      await seedTenancy(t);
      await seedRun128(t);
      await t.execute(sql`
        INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
        VALUES (${m1Ids.localEnvironment}, ${projectId}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${userId})
      `);
      await t.execute(sql`
        INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
        VALUES (${walletId}, ${m1Ids.localEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'builtin', 'active')
      `);
      id1 = (await seedConfirmedAttempt(t)).id;
      id2 = (await seedConfirmedAttempt(t)).id;
    });

    const deploymentsRepo = new DeploymentsRepository();
    const registrySyncRepo = new RegistrySyncRepository();
    const environments = new EnvironmentReadServiceStandIn({
      environments: [{ ...localEnvironment, watcherAutoStart: false }],
    });
    const queue = {
      sendInTx: vi.fn().mockResolvedValue(randomUUID()),
    } as unknown as m1.QueueService;
    const permissions = {
      forJob: (env: m1.JobContext<"m2.sync-registry">["data"]) =>
        Promise.resolve({
          actor: env.actor,
          organizationId: env.orgId,
          projectId: env.projectId,
          correlationId: env.correlationId,
        }),
      can: vi.fn(),
      assertCan: vi.fn(),
      evaluateMany: vi.fn(),
    } as unknown as m5.PermissionService;

    const handler = new SyncRegistryHandler(
      db,
      deploymentsRepo,
      registrySyncRepo,
      environments,
      queue,
      {
        clientFor: () =>
          Promise.resolve({ ok: true, value: { getCode: () => Promise.resolve("0x6001") } }),
      } as unknown as m1.RpcClientFactory,
      permissions,
    );

    await Promise.all([handler.handle(jobFor(id1)), handler.handle(jobFor(id2))]);

    const entries = await db.withTransaction((t) =>
      t.execute(sql`SELECT version, status FROM deploy.registry_entries ORDER BY version ASC`),
    );
    expect(entries.rows).toEqual([
      { version: 1, status: "superseded" },
      { version: 2, status: "active" },
    ]);
  });
});
