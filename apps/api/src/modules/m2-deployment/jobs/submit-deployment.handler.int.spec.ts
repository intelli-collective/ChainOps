// C-021 submit job against a real database, permission service, lifecycle and audit. The signer,
// gate and chain are stand-ins; the real signer runs in submit-deployment.hardhat.int.spec.ts.
import {
  type CorrelationId,
  type DeploymentAttemptId,
  type JobId,
  type m1,
  type SignerRefusalCode,
  type TxHash,
  type m5,
  NOTIFICATION_DATA_SCHEMAS,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { keccak256 } from "viem";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
import { realLifecycle } from "../../../../test/support/m5/lifecycle-real.js";
import {
  openRollbackTx,
  realPermissions,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { assertDeliveredTwice } from "../../../../test/support/queue/assert-delivered-twice.js";
import {
  ArtifactReadServiceStandIn,
  EnvironmentReadServiceStandIn,
  escrowArtifactRef,
  escrowBytecode,
  hardhatAccount0Address,
  InMemoryChain,
  localEnvironment,
  m1Ids,
  RpcClientFactoryStandIn,
  run128Summary,
  RunReadServiceStandIn,
  SignerStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import { DeploymentGateStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { PresignRecheckService } from "../application/presign-recheck.service.js";
import { DeploymentsRepository } from "../infra/deployments.repository.js";
import { deployments } from "../infra/tables/deployments.table.js";
import { SubmitDeploymentHandler } from "./submit-deployment.handler.js";

const QUEUE = "m2.submit-deployment";
const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = localEnvironment.walletId!;

let fixture: RollbackFixture;
let tx: Tx;

beforeEach(async () => {
  fixture = await openRollbackTx();
  tx = fixture.tx;
  await seedTenancy(tx);
  await seedRun128(tx);
  await tx.execute(sql`
    INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
    VALUES (${m1Ids.localEnvironment}, ${projectId}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${userId})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
    VALUES (${walletId}, ${m1Ids.localEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'builtin', 'active')
  `);
});

afterEach(async () => {
  await fixture.rollback();
});

async function insertAttempt(
  values: Partial<typeof deployments.$inferInsert> = {},
): Promise<DeploymentAttemptId> {
  const id = randomUUID() as DeploymentAttemptId;
  await tx.insert(deployments).values({
    id,
    projectId,
    runId: m1Ids.run128,
    artifactId: escrowArtifactRef.artifactId,
    artifactSha256: escrowArtifactRef.sha256,
    environmentId: m1Ids.localEnvironment,
    network: "local_hardhat",
    chainId: 31337n,
    walletId,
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
    stage: "queued",
    correlationId: "corr-submit",
    ...values,
  });
  return id;
}

function setup(options: { refuseWith?: SignerRefusalCode } = {}) {
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  const repo = new DeploymentsRepository();
  const chain = new InMemoryChain(31337);
  chain.balances.set(hardhatAccount0Address, 10n ** 19n);
  chain.pendingNonces.set(hardhatAccount0Address, 4n);
  const rpcFactory = new RpcClientFactoryStandIn({
    chains: new Map([[m1Ids.localEnvironment, chain]]),
  });
  const signer = new SignerStandIn(options);
  const gate = new DeploymentGateStandIn().allow(m1Ids.run128, "local_hardhat");
  const permissions = realPermissions(tx);
  const sent: Array<{ queue: string; payload: unknown }> = [];
  const deleted: JobId[] = [];
  const notified: m5.NotificationPublishInput[] = [];
  const notifications = {
    publishInTx: (_tx: unknown, _ctx: unknown, input: m5.NotificationPublishInput) => {
      // The real service validates the data before it queues the delivery job.
      NOTIFICATION_DATA_SCHEMAS["deployment.failed"].parse(input.data);
      notified.push(input);
      return Promise.resolve(randomUUID() as JobId);
    },
  } as m5.NotificationService;
  const queue = {
    sendInTx: (_tx: unknown, name: string, payload: unknown) => {
      sent.push({ queue: name, payload });
      return Promise.resolve(randomUUID() as JobId);
    },
    deleteJob: (_queue: string, id: JobId) => {
      deleted.push(id);
      return Promise.resolve();
    },
  } as unknown as m1.QueueService;
  const recheck = new PresignRecheckService(
    db,
    permissions,
    realLifecycle(tx),
    gate,
    new RunReadServiceStandIn([{ summary: run128Summary }]),
    new ArtifactReadServiceStandIn({
      artifacts: [{ ref: escrowArtifactRef, abi: [], creationBytecode: escrowBytecode }],
    }),
    new EnvironmentReadServiceStandIn({ environments: [localEnvironment] }),
    rpcFactory,
  );
  const handler = new SubmitDeploymentHandler(
    db,
    repo,
    recheck,
    signer,
    queue,
    rpcFactory,
    permissions,
    realAudit(tx),
    notifications,
  );
  return { handler, chain, signer, gate, sent, deleted, notified };
}

const jobData = (deploymentAttemptId: DeploymentAttemptId) => ({
  v: 1 as const,
  orgId: fx.org.chainOpsTeam.id,
  projectId,
  correlationId: randomUUID() as CorrelationId,
  actor: {
    kind: "system" as const,
    component: "m2.deployment-submitter" as const,
    onBehalfOfUserId: userId,
  },
  deploymentAttemptId,
  requestedByUserId: userId,
});

const jobFor = (id: DeploymentAttemptId): m1.JobContext<typeof QUEUE> => ({
  id: randomUUID() as JobId,
  queue: QUEUE,
  data: jobData(id),
  retryCount: 0,
});

const deadFor = (id: DeploymentAttemptId): m1.DeadLetterContext<typeof QUEUE> => ({
  ...jobFor(id),
  sourceJobId: randomUUID() as JobId,
});

async function read(id: DeploymentAttemptId) {
  const rows = await tx.execute(sql`
    SELECT status, stage, failure_reason, failure_detail_code, nonce, raw_signed_tx, tx_hash
    FROM deploy.deployments WHERE id = ${id}
  `);
  return rows.rows[0] as {
    status: string;
    stage: string | null;
    failure_reason: string | null;
    failure_detail_code: string | null;
    nonce: string | null;
    raw_signed_tx: string | null;
    tx_hash: string | null;
  };
}

async function audited(): Promise<string[]> {
  const rows = await tx.execute(
    sql`SELECT action FROM platform.audit_events WHERE action LIKE 'm2.%' ORDER BY action`,
  );
  return rows.rows.map((row) => (row as { action: string }).action);
}

/** Bytes a worker would have stored before it died. */
const RAW = "0x02f86c827a690401" as const;
const signedRow = { nonce: 4n, rawSignedTx: RAW, txHash: keccak256(RAW) as TxHash };

describe("m2.submit-deployment", () => {
  it("[AC-#213] signs, stores, broadcasts once and marks the attempt Submitted", async () => {
    const { handler, chain, signer, sent } = setup();
    const id = await insertAttempt();

    await handler.handle(jobFor(id));

    const row = await read(id);
    expect(row).toMatchObject({ status: "pending", stage: "submitted", nonce: "4" });
    expect(chain.sentRawTransactions).toEqual([row.raw_signed_tx]);
    expect(row.tx_hash).toBe(keccak256(row.raw_signed_tx as `0x${string}`));
    expect(signer.calls).toHaveLength(1);
    expect(sent).toMatchObject([
      { queue: "m2.confirm-deployment", payload: { deploymentAttemptId: id } },
    ]);
    expect(await audited()).toEqual(["m2.deployment.submitted"]);
  });

  it("[TST-08] delivered twice sends one transaction", async () => {
    const { handler, chain, signer, sent } = setup();
    const id = await insertAttempt();

    await assertDeliveredTwice(
      (job) => handler.handle(job),
      jobFor(id),
      async () => ({
        row: await read(id),
        broadcasts: chain.sentRawTransactions.length,
        signatures: signer.calls.length,
        jobs: sent.length,
        audit: await audited(),
      }),
    );
    expect(chain.sentRawTransactions).toHaveLength(1);
  });

  it.each([
    ["a redelivery", (h: SubmitDeploymentHandler, id: DeploymentAttemptId) => h.handle(jobFor(id))],
    [
      "dead-letter recovery",
      (h: SubmitDeploymentHandler, id: DeploymentAttemptId) => h.recover(deadFor(id)),
    ],
  ])("[AC-#213] after a crash, %s re-sends the stored bytes unsigned again", async (_, run) => {
    const { handler, chain, signer } = setup();
    const id = await insertAttempt(signedRow);

    await run(handler, id);

    expect(chain.sentRawTransactions).toEqual([RAW]);
    expect(signer.calls).toHaveLength(0);
    expect(await read(id)).toMatchObject({ stage: "submitted", raw_signed_tx: RAW });
  });

  it("[AC-#213] a Failed attempt notifies the deployer once", async () => {
    const { handler, notified } = setup({ refuseWith: "NONCE_MISMATCH" });
    const id = await insertAttempt();

    await handler.handle(jobFor(id));
    await handler.handle(jobFor(id));
    await handler.recover(deadFor(id));

    expect(notified).toMatchObject([
      {
        type: "deployment.failed",
        resource: { type: "deployment", id },
        hints: { deployerUserId: userId },
        data: {
          deploymentAttemptId: id,
          contractName: "Escrow",
          failureReason: "blocked_before_signing",
          detailCode: "NONCE_MISMATCH",
        },
      },
    ]);
  });

  it("[ADR-017 r4] a crash after the nonce journal is settled as Signing failed", async () => {
    const { handler, chain, deleted } = setup();
    const id = await insertAttempt({ nonce: 4n });
    const job = deadFor(id);

    await handler.recover(job);

    expect(await read(id)).toMatchObject({ status: "failed", failure_reason: "signing_failed" });
    expect(chain.sentRawTransactions).toEqual([]);
    expect(deleted).toEqual([job.sourceJobId]);
  });

  it("[D1] recovery releases the wallet's queue key even when nothing is left to do", async () => {
    const { handler, chain, deleted } = setup();
    const id = await insertAttempt({ ...signedRow, stage: "submitted" });
    const job = deadFor(id);

    await handler.recover(job);

    expect(chain.sentRawTransactions).toEqual([]);
    expect(deleted).toEqual([job.sourceJobId]);
  });

  it("[BR-019] a broadcast the node does not know afterwards is Unknown, never Failed", async () => {
    const { handler, chain, sent } = setup();
    chain.deployClient = lost(chain);
    const id = await insertAttempt(signedRow);

    await handler.handle(jobFor(id));

    expect(await read(id)).toMatchObject({ status: "unknown", stage: null });
    expect(sent).toEqual([]);
  });

  it("[ADR-025 r4.4] an error for a transaction the node already has still ends Submitted", async () => {
    const { handler, chain } = setup();
    chain.deployClient = lost(chain);
    chain.transactions.set(signedRow.txHash, { hash: signedRow.txHash } as m1.RpcTransaction);
    const id = await insertAttempt(signedRow);

    await handler.handle(jobFor(id));

    expect(await read(id)).toMatchObject({ status: "pending", stage: "submitted" });
  });

  describe("refusals end the attempt and complete the job", () => {
    async function expectRefused(id: DeploymentAttemptId, reason: string, code: string) {
      expect(await read(id)).toMatchObject({
        status: "failed",
        failure_reason: reason,
        failure_detail_code: code,
        raw_signed_tx: null,
      });
      expect(await audited()).toEqual(["m2.deployment.failed"]);
      // The wallet is free for the next attempt (one unresolved attempt per wallet).
      await expect(insertAttempt()).resolves.toBeDefined();
    }

    it("[BR-020] the requester lost their project role", async () => {
      const { handler, chain } = setup();
      const id = await insertAttempt();
      await tx.execute(
        sql`DELETE FROM platform.project_members WHERE project_id = ${projectId} AND user_id = ${userId}`,
      );

      await handler.handle(jobFor(id));

      expect(chain.sentRawTransactions).toEqual([]);
      await expectRefused(id, "blocked_before_signing", "PERMISSION_REVOKED");
    });

    it("[BR-023] the project was archived", async () => {
      const { handler, chain } = setup();
      const id = await insertAttempt();
      await tx.execute(
        sql`UPDATE platform.projects SET archived_at = now(), archived_by_user_id = ${fx.user.pm.id} WHERE id = ${projectId}`,
      );

      await handler.handle(jobFor(id));

      expect(chain.sentRawTransactions).toEqual([]);
      await expectRefused(id, "blocked_before_signing", "PROJECT_ARCHIVED");
    });

    it("[AC-#259-05] [BR-007] a gate denial ends the attempt Failed (Blocked before signing) and frees the wallet", async () => {
      const { handler, signer, gate } = setup();
      gate.deny(m1Ids.run128, "local_hardhat", ["APPROVAL_REJECTED"]);
      const id = await insertAttempt();

      await handler.handle(jobFor(id));

      expect(signer.calls).toHaveLength(0);
      await expectRefused(id, "blocked_before_signing", "APPROVAL_REJECTED");
    });

    it("[BR-009] the balance no longer covers the frozen maximum cost", async () => {
      const { handler, chain } = setup();
      chain.balances.set(hardhatAccount0Address, 1n);
      const id = await insertAttempt();

      await handler.handle(jobFor(id));

      await expectRefused(id, "blocked_before_signing", "INSUFFICIENT_BALANCE");
    });

    it("[ADR-025 r9] the deployer wallet was replaced", async () => {
      const { handler } = setup();
      const id = await insertAttempt({ walletGeneration: 2 });

      await handler.handle(jobFor(id));

      await expectRefused(id, "blocked_before_signing", "WALLET_NOT_READY");
    });

    it.each([
      ["NONCE_MISMATCH", "blocked_before_signing"],
      ["DECRYPTION_FAILED", "signing_failed"],
    ] as const)("[ADR-025 r3.3] the signer answers %s", async (refuseWith, reason) => {
      const { handler, chain } = setup({ refuseWith });
      const id = await insertAttempt();

      await handler.handle(jobFor(id));

      expect(chain.sentRawTransactions).toEqual([]);
      await expectRefused(id, reason, refuseWith);
    });
  });
});

/** A node that takes nothing: every send errors. */
function lost(chain: InMemoryChain): InMemoryChain["deployClient"] {
  const original = chain.deployClient.bind(chain);
  return (environmentId) => ({
    ...original(environmentId),
    sendRawTransaction: () => Promise.reject(new Error("node unavailable")),
  });
}
