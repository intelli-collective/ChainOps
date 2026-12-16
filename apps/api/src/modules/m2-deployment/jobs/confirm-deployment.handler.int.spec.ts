// `m2.confirm-deployment` against a real database, permission service, audit and pg-boss queue.
import {
  type Address,
  type BlockHash,
  type CorrelationId,
  type DeploymentAttemptId,
  type JobEnvelope,
  type JobId,
  type m1,
  type m5,
  NOTIFICATION_DATA_SCHEMAS,
  type TxHash,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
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
  InMemoryChain,
  localEnvironment,
  m1Ids,
  RpcClientFactoryStandIn,
  sepoliaEnvironment,
} from "../../../../test/support/stand-ins/m1/index.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { deploymentConfirmedEventId } from "../domain/deployment-confirmed-event-id.js";
import { deploymentFailedEventId } from "../domain/deployment-failed-event-id.js";
import { DeploymentsRepository } from "../infra/deployments.repository.js";
import { deployments } from "../infra/tables/deployments.table.js";
import { transactions } from "../infra/tables/transactions.table.js";
import { ConfirmDeploymentHandler } from "./confirm-deployment.handler.js";

const QUEUE = "m2.confirm-deployment";
const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = localEnvironment.walletId!;
const sepoliaWalletId = sepoliaEnvironment.walletId!;
const blockHash = ("0x" + "bb".repeat(32)) as BlockHash;
const contractAddress = ("0x" + "cc".repeat(20)) as Address;

const uniqueTxHash = (): TxHash => ("0x" + randomBytes(32).toString("hex")) as TxHash;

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

async function seedSubmittedAttempt(
  overrides: Partial<typeof deployments.$inferInsert> = {},
): Promise<{ id: DeploymentAttemptId; txHash: TxHash }> {
  const id = randomUUID() as DeploymentAttemptId;
  const txHash = overrides.txHash ?? uniqueTxHash();
  const environmentId = overrides.environmentId ?? m1Ids.localEnvironment;
  const chainId = overrides.chainId ?? 31337n;
  await tx.insert(deployments).values({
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
    status: "pending",
    stage: "submitted",
    nonce: 1n,
    rawSignedTx: "0xdeadbeef",
    txHash,
    signedAt: new Date(),
    submittedAt: new Date(),
    correlationId: "corr-confirm-int",
    ...overrides,
  });
  await tx.insert(transactions).values({
    deploymentId: id,
    projectId,
    environmentId,
    chainId,
    txHash,
    signerAddress: hardhatAccount0Address,
    nonce: 1n,
  });
  return { id, txHash };
}

function setup(options: { rpcUnavailable?: boolean } = {}) {
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  const repo = new DeploymentsRepository();
  const localChain = new InMemoryChain(31337);
  localChain.blockNumber = 10n;
  const sepoliaChain = new InMemoryChain(11155111);
  sepoliaChain.blockNumber = 10n;

  const rpcFactory = new RpcClientFactoryStandIn({
    chains: options.rpcUnavailable
      ? new Map()
      : new Map([
          [m1Ids.localEnvironment, localChain],
          [m1Ids.sepoliaEnvironment, sepoliaChain],
        ]),
  });
  const environments = new EnvironmentReadServiceStandIn({
    environments: [localEnvironment, sepoliaEnvironment],
  });
  const permissions = realPermissions(tx);
  const sent: Array<{
    queue: string;
    payload: unknown;
    options?: Parameters<m1.QueueService["sendInTx"]>[3];
  }> = [];
  const notified: m5.NotificationPublishInput[] = [];
  const notifications = {
    publishInTx: (_tx: unknown, _ctx: unknown, input: m5.NotificationPublishInput) => {
      if (input.type === "deployment.confirmed") {
        NOTIFICATION_DATA_SCHEMAS["deployment.confirmed"].parse(input.data);
      } else if (input.type === "deployment.failed") {
        NOTIFICATION_DATA_SCHEMAS["deployment.failed"].parse(input.data);
      }
      notified.push(input);
      return Promise.resolve(randomUUID() as JobId);
    },
  } as m5.NotificationService;
  const queue = {
    sendInTx: (
      _tx: unknown,
      name: string,
      payload: unknown,
      opts?: Parameters<m1.QueueService["sendInTx"]>[3],
    ) => {
      sent.push({ queue: name, payload, options: opts });
      return Promise.resolve(randomUUID() as JobId);
    },
  } as unknown as m1.QueueService;

  const handler = new ConfirmDeploymentHandler(
    db,
    repo,
    environments,
    queue,
    rpcFactory,
    permissions,
    realAudit(tx),
    notifications,
  );
  return { handler, localChain, sepoliaChain, sent, notified };
}

function makeReceipt(
  txHash: TxHash,
  status: "success" | "reverted" = "success",
  blockNumber = 10n,
): m1.RpcReceipt {
  return {
    txHash,
    status,
    blockNumber,
    blockHash,
    contractAddress: status === "success" ? contractAddress : null,
    gasUsed: 120_000n,
    effectiveGasPriceWei: 2_000_000_000n,
    from: hardhatAccount0Address,
    to: null,
  };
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
    actor: { kind: "system", component: "m2.deployment-confirmer" },
    deploymentAttemptId,
  },
});

async function readAttempt(id: DeploymentAttemptId) {
  const rows = await tx.execute(sql`
    SELECT status, stage, failure_reason, error_message, registry_sync_status, confirmed_at, failed_at, unknown_at
    FROM deploy.deployments WHERE id = ${id}
  `);
  return rows.rows[0] as {
    status: string;
    stage: string | null;
    failure_reason: string | null;
    error_message: string | null;
    registry_sync_status: string | null;
    confirmed_at: Date | null;
    failed_at: Date | null;
    unknown_at: Date | null;
  };
}

async function readTx(id: DeploymentAttemptId) {
  const rows = await tx.execute(sql`
    SELECT block_number, block_hash, confirmations, receipt_status, gas_used, effective_gas_price_wei, fee_wei, receipt_at, receipt
    FROM deploy.transactions WHERE deployment_id = ${id}
  `);
  return rows.rows[0] as {
    block_number: string | null;
    block_hash: string | null;
    confirmations: string | null;
    receipt_status: string | null;
    gas_used: string | null;
    effective_gas_price_wei: string | null;
    fee_wei: string | null;
    receipt_at: Date | null;
    receipt: Record<string, string | null> | null;
  };
}

async function audited(): Promise<string[]> {
  const rows = await tx.execute(
    sql`SELECT action FROM platform.audit_events WHERE action LIKE 'm2.%' ORDER BY action`,
  );
  return rows.rows.map((r) => (r as { action: string }).action);
}

describe("m2.confirm-deployment (#228)", () => {
  it("[#228] confirms on Local (1 confirmation), records receipt, audits, notifies, and enqueues m2.sync-registry", async () => {
    const { handler, localChain, sent, notified } = setup();
    const { id, txHash } = await seedSubmittedAttempt();
    localChain.receipts.set(txHash, makeReceipt(txHash, "success", 10n));

    await handler.handle(jobFor(id));

    expect(await readAttempt(id)).toMatchObject({
      status: "confirmed",
      stage: null,
      registry_sync_status: "sync_pending",
    });
    const savedTx = await readTx(id);
    expect(savedTx).toMatchObject({
      block_number: "10",
      block_hash: blockHash,
      confirmations: "1",
      receipt_status: "success",
      gas_used: "120000",
      effective_gas_price_wei: "2000000000",
      fee_wei: "240000000000000",
    });
    expect(savedTx.receipt).toMatchObject({ contractAddress });
    expect(await audited()).toEqual(["m2.deployment.confirmed"]);
    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({
      type: "deployment.confirmed",
      eventId: deploymentConfirmedEventId(id),
      display: {
        title: "Deployment confirmed",
        body: "Escrow deployed on Local Hardhat.",
      },
    });
    expect(sent).toEqual([
      {
        queue: "m2.sync-registry",
        payload: expect.objectContaining({ deploymentAttemptId: id }) as unknown,
        options: { singletonKey: id },
      },
    ]);
  });

  it("[#228] Sepolia 1 confirmation stays confirming, then 2 confirmations confirms with one notification", async () => {
    const { handler, sepoliaChain, sent, notified } = setup();
    const { id, txHash } = await seedSubmittedAttempt({
      environmentId: m1Ids.sepoliaEnvironment,
      network: "sepolia",
      chainId: 11155111n,
    });
    sepoliaChain.receipts.set(txHash, makeReceipt(txHash, "success", 10n));

    await handler.handle(jobFor(id));
    expect(await readAttempt(id)).toMatchObject({ status: "pending", stage: "confirming" });
    expect(await readTx(id)).toMatchObject({ confirmations: "1", receipt_status: "success" });
    expect(notified).toHaveLength(0);
    expect(sent).toEqual([
      {
        queue: "m2.confirm-deployment",
        payload: expect.objectContaining({ deploymentAttemptId: id }) as unknown,
        options: { startAfterSeconds: 10 },
      },
    ]);

    sepoliaChain.blockNumber = 11n;
    await handler.handle(jobFor(id));
    expect(await readAttempt(id)).toMatchObject({
      status: "confirmed",
      stage: null,
      registry_sync_status: "sync_pending",
    });
    expect(await readTx(id)).toMatchObject({ confirmations: "2" });
    expect(notified).toHaveLength(1);
    expect(notified[0]?.type).toBe("deployment.confirmed");
  });

  it("[#228] reverted receipt marks failed with reason reverted, audits, and notifies", async () => {
    const { handler, localChain, sent, notified } = setup();
    const { id, txHash } = await seedSubmittedAttempt();
    localChain.receipts.set(txHash, makeReceipt(txHash, "reverted", 10n));

    await handler.handle(jobFor(id));

    expect(await readAttempt(id)).toMatchObject({
      status: "failed",
      stage: null,
      failure_reason: "reverted",
      error_message: "Transaction reverted.",
    });
    expect(await readTx(id)).toMatchObject({ receipt_status: "reverted" });
    expect(await audited()).toEqual(["m2.deployment.failed"]);
    expect(notified).toHaveLength(1);
    expect(notified[0]).toMatchObject({
      type: "deployment.failed",
      eventId: deploymentFailedEventId(id),
    });
    expect(sent).toEqual([]);
  });

  it("[#228] delivered twice produces one status change, one audit row, and one notification", async () => {
    const { handler, localChain, notified } = setup();
    const { id, txHash } = await seedSubmittedAttempt();
    localChain.receipts.set(txHash, makeReceipt(txHash, "success", 10n));

    await assertDeliveredTwice(
      (job) => handler.handle(job),
      jobFor(id),
      async () => ({
        attempt: await readAttempt(id),
        audits: await audited(),
        notifications: notified.length,
      }),
    );
  });

  it("[#228] timeout gives unknown with no audit/notification; RPC error re-enqueues", async () => {
    const rpcDown = setup({ rpcUnavailable: true });
    const { id: freshId } = await seedSubmittedAttempt({ submittedAt: new Date() });
    await rpcDown.handler.handle(jobFor(freshId));
    expect(await readAttempt(freshId)).toMatchObject({ status: "pending", stage: "submitted" });
    expect(rpcDown.sent).toEqual([
      {
        queue: "m2.confirm-deployment",
        payload: expect.objectContaining({ deploymentAttemptId: freshId }) as unknown,
        options: { startAfterSeconds: 2 },
      },
    ]);

    // Finalize the first attempt so the wallet's unresolved-attempt unique index allows seeding the next.
    await tx.execute(
      sql`UPDATE deploy.deployments SET status = 'confirmed', stage = null WHERE id = ${freshId}`,
    );

    const { handler, sent, notified } = setup();
    const { id: expiredId } = await seedSubmittedAttempt({
      submittedAt: new Date(Date.now() - 31_000),
    });
    await handler.handle(jobFor(expiredId));
    expect(await readAttempt(expiredId)).toMatchObject({ status: "unknown", stage: null });
    expect(await audited()).toEqual([]);
    expect(notified).toEqual([]);
    expect(sent).toEqual([
      {
        queue: "m2.reconcile-deployment",
        payload: expect.objectContaining({ deploymentAttemptId: expiredId }) as unknown,
        options: { singletonKey: expiredId },
      },
    ]);
  });

  it("[#228] archived project still finalizes", async () => {
    await tx.execute(sql`UPDATE platform.projects SET archived_at = now() WHERE id = ${projectId}`);
    const { handler, localChain, notified } = setup();
    const { id, txHash } = await seedSubmittedAttempt();
    localChain.receipts.set(txHash, makeReceipt(txHash, "success", 10n));

    await handler.handle(jobFor(id));

    expect(await readAttempt(id)).toMatchObject({ status: "confirmed", stage: null });
    expect(notified).toHaveLength(1);
  });

  it("[#228] already finalized or unknown attempt makes no changes", async () => {
    const { handler, sent, notified } = setup();

    for (const status of ["confirmed", "failed", "unknown"] as const) {
      const { id } = await seedSubmittedAttempt({ status, stage: null });
      await handler.handle(jobFor(id));
      expect(await readAttempt(id)).toMatchObject({ status, stage: null });
    }
    expect(sent).toEqual([]);
    expect(notified).toEqual([]);
  });
});

describe("m2.confirm-deployment real pg-boss re-enqueue (#228)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let db: DatabaseService;
  let queue: QueueService;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    db = new DatabaseService("worker");
    await db.connect();
    queue = new QueueService("worker");
  }, 60_000);

  afterAll(async () => {
    vi.unstubAllEnvs();
    await queue.stop();
    await db.onApplicationShutdown();
    await database.stop();
  });

  it("[#228] follow-up m2.confirm-deployment job exists in pg-boss after re-enqueue", async () => {
    const id = randomUUID() as DeploymentAttemptId;
    const txHash = uniqueTxHash();
    const sepoliaChain = new InMemoryChain(11155111);
    sepoliaChain.blockNumber = 10n;
    sepoliaChain.receipts.set(txHash, makeReceipt(txHash, "success", 10n));

    await db.withTransaction(async (t) => {
      await seedTenancy(t);
      await seedRun128(t);
      await t.execute(sql`
        INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
        VALUES (${m1Ids.sepoliaEnvironment}, ${projectId}, 'Sepolia', 'sepolia', 11155111, 2, 'Human approval', ${userId})
      `);
      await t.execute(sql`
        INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
        VALUES (${sepoliaWalletId}, ${m1Ids.sepoliaEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'generated', 'active')
      `);
      await t.insert(deployments).values({
        id,
        projectId,
        runId: m1Ids.run128,
        artifactId: escrowArtifactRef.artifactId,
        artifactSha256: escrowArtifactRef.sha256,
        environmentId: m1Ids.sepoliaEnvironment,
        network: "sepolia",
        chainId: 11155111n,
        walletId: sepoliaWalletId,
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
        status: "pending",
        stage: "submitted",
        nonce: 1n,
        rawSignedTx: "0xdeadbeef",
        txHash,
        signedAt: new Date(),
        submittedAt: new Date(),
        correlationId: "corr-pgboss-228",
      });
      await t.insert(transactions).values({
        deploymentId: id,
        projectId,
        environmentId: m1Ids.sepoliaEnvironment,
        chainId: 11155111n,
        txHash,
        signerAddress: hardhatAccount0Address,
        nonce: 1n,
      });
    });

    const repo = new DeploymentsRepository();
    const rpcFactory = new RpcClientFactoryStandIn({
      chains: new Map([[m1Ids.sepoliaEnvironment, sepoliaChain]]),
    });
    const environments = new EnvironmentReadServiceStandIn({ environments: [sepoliaEnvironment] });

    let handled = false;
    const handler = new ConfirmDeploymentHandler(
      db,
      repo,
      environments,
      queue,
      rpcFactory,
      {
        forJob: (env: JobEnvelope) =>
          Promise.resolve({
            actor: env.actor,
            organizationId: env.orgId,
            ...(env.projectId === undefined ? {} : { projectId: env.projectId }),
            correlationId: env.correlationId,
          }),
        can: vi.fn(),
        assertCan: vi.fn(),
        evaluateMany: vi.fn(),
      },
      { recordInTx: vi.fn().mockResolvedValue(undefined) } as unknown as m5.AuditService,
      { publishInTx: vi.fn().mockResolvedValue(undefined) } as m5.NotificationService,
    );

    queue.register(QUEUE, async (job) => {
      if (handled) return;
      await handler.handle(job);
      handled = true;
    });
    await queue.start();

    await db.withTransaction((t) =>
      queue.sendInTx(t, QUEUE, jobFor(id).data, { singletonKey: id }),
    );

    await expect.poll(() => handled, { timeout: 10_000 }).toBe(true);

    const followUp = await db.withTransaction((t) =>
      t.execute(sql`
        SELECT count(*)::int AS count
        FROM pgboss.job
        WHERE name = ${QUEUE}
          AND state = 'created'
          AND data->>'deploymentAttemptId' = ${id}
      `),
    );
    expect((followUp.rows[0] as { count: number }).count).toBe(1);
  });
});
