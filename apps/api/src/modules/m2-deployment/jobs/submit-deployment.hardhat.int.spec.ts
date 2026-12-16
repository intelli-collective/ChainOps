// F-10a end to end on a real chain (TST-12): request through the API app, then the real worker with
// its real signer, M4 gate and pg-boss on hardhat-node, never Sepolia. Skipped when the test
// environment has no hardhat-node (CHAINOPS_LOCAL_RPC_URL unset), like the C-019 suite.
import {
  type CorrelationId,
  type DeploymentAttemptId,
  type JobId,
  type m1,
} from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { sql } from "drizzle-orm";
import { randomBytes, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPublicClient, http } from "viem";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  demoArtifactFilesStep,
  demoReleaseStep,
} from "../../../../test/support/m1/demo-release.js";
import { demoGovernanceStep } from "../../../../test/support/m4/demo-governance.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { hardhatAccount0Address, m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { AppModule } from "../../../app.module.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { startWorker } from "../../../worker.js";
import { RequestDeploymentService } from "../application/request-deployment.service.js";
import { SubmitDeploymentHandler } from "./submit-deployment.handler.js";

const rpcUrl = process.env.CHAINOPS_LOCAL_RPC_URL;
const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = "019ae000-0000-7000-8000-000000021301";

describe.skipIf(!rpcUrl)("submit a deployment on hardhat-node", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let storage: string;
  let api: INestApplicationContext;
  let worker: INestApplicationContext;
  let db: DatabaseService;
  // Created in beforeAll: a skipped suite is still collected, and there is no URL then.
  let chain: ReturnType<typeof createPublicClient>;

  beforeAll(async () => {
    chain = createPublicClient({ transport: http(rpcUrl) });
    database = await startTestDatabase();
    storage = await mkdtemp(join(tmpdir(), "chainops-213-"));
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    vi.stubEnv("CHAINOPS_STORAGE_DIR", storage);
    vi.stubEnv("CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS", "1");

    api = await NestFactory.createApplicationContext(AppModule, {
      logger: false,
      abortOnError: false,
    });
    await api.get(QueueService).start();
    db = api.get(DatabaseService);
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await demoReleaseStep.insert(tx);
      await demoArtifactFilesStep.insert(tx);
      await demoGovernanceStep.insert(tx);
      await tx.execute(sql`
        INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id, connection_status)
        VALUES (${m1Ids.localEnvironment}, ${projectId}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${userId}, 'reachable')
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
        VALUES (${walletId}, ${m1Ids.localEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'builtin', 'active')
      `);
    });
    // Worker only: the API refuses to boot with it (ADR-016).
    vi.stubEnv("CHAINOPS_WALLET_KEY", randomBytes(32).toString("base64"));
    worker = (await startWorker(new EventEmitter())).app;
  }, 120_000);

  afterAll(async () => {
    await worker?.close();
    await api?.close();
    await database?.stop();
    if (storage) await rm(storage, { recursive: true, force: true });
    vi.unstubAllEnvs();
  });

  const read = async (id: DeploymentAttemptId) => {
    const result = await db.db.execute(
      sql`SELECT status, stage, raw_signed_tx, tx_hash, failure_detail_code FROM deploy.deployments WHERE id = ${id}`,
    );
    return result.rows[0] as {
      status: string;
      stage: string | null;
      raw_signed_tx: string | null;
      tx_hash: `0x${string}` | null;
      failure_detail_code: string | null;
    };
  };

  const request = () =>
    api.get(RequestDeploymentService, { strict: false }).requestDeployment(userCtx(userId), {
      projectId,
      runId: m1Ids.run128,
      artifactId: m1Ids.escrowArtifact,
      environmentId: m1Ids.localEnvironment,
      constructorArgs: [hardhatAccount0Address],
      valueWei: 0n,
    });

  it("[AC-#213] a crash after storing the raw transaction re-sends it and deploys once", async () => {
    const before = await chain.getTransactionCount({ address: hardhatAccount0Address });
    const created = await request();
    if (!created.ok) throw new Error(JSON.stringify(created.error));
    const id = created.value.id;
    // A double click: the wallet already has an unresolved attempt.
    expect(await request()).toMatchObject({ ok: false });

    // The worker signs and stores, then dies before the broadcast.
    const handler = worker.get(SubmitDeploymentHandler, { strict: false });
    const internals = handler as unknown as { send(): Promise<void> };
    const crash = vi.spyOn(internals, "send").mockRejectedValueOnce(new Error("killed"));
    const job: m1.JobContext<"m2.submit-deployment"> = {
      id: randomUUID() as JobId,
      queue: "m2.submit-deployment",
      retryCount: 0,
      data: {
        v: 1,
        orgId: fx.org.chainOpsTeam.id,
        projectId,
        correlationId: randomUUID() as CorrelationId,
        actor: { kind: "system", component: "m2.deployment-submitter" },
        deploymentAttemptId: id,
        requestedByUserId: userId,
      },
    };
    await expect(handler.handle(job)).rejects.toThrow("killed");
    crash.mockRestore();
    const stored = await read(id);
    expect(stored).toMatchObject({ status: "pending", stage: "queued" });
    expect(stored.raw_signed_tx).not.toBeNull();
    expect(await chain.getTransactionCount({ address: hardhatAccount0Address })).toBe(before);

    // The queued job is delivered to the restarted worker.
    await worker.get(QueueService).start();
    await expect.poll(async () => (await read(id)).stage, { timeout: 30_000 }).toBe("submitted");
    expect((await read(id)).raw_signed_tx).toBe(stored.raw_signed_tx);
    const receipt = await chain.waitForTransactionReceipt({ hash: stored.tx_hash! });
    expect(receipt.status).toBe("success");
    expect(receipt.contractAddress).toBeTruthy();
    // Delivered once more: still one transaction.
    await handler.handle(job);
    expect(await chain.getTransactionCount({ address: hardhatAccount0Address })).toBe(before + 1);
  }, 90_000);
});
