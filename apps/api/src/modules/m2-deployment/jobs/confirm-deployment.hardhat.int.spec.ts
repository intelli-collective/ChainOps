// End-to-end confirmation on hardhat-node (TST-12): request -> submit -> confirm.
// Skipped when CHAINOPS_LOCAL_RPC_URL is unset.
import type { DeploymentAttemptId } from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

const rpcUrl = process.env.CHAINOPS_LOCAL_RPC_URL;
const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = "019ae000-0000-7000-8000-000000022801";

describe.skipIf(!rpcUrl)("confirm a deployment on hardhat-node (#228)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let storage: string;
  let api: INestApplicationContext;
  let worker: INestApplicationContext;
  let db: DatabaseService;

  beforeAll(async () => {
    database = await startTestDatabase();
    storage = await mkdtemp(join(tmpdir(), "chainops-228-"));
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
    vi.stubEnv("CHAINOPS_WALLET_KEY", randomBytes(32).toString("base64"));
    worker = (await startWorker(new EventEmitter())).app;
    await worker.get(QueueService).start();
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
      sql`SELECT status, stage, registry_sync_status, confirmed_at FROM deploy.deployments WHERE id = ${id}`,
    );
    return result.rows[0] as {
      status: string;
      stage: string | null;
      registry_sync_status: string | null;
      confirmed_at: Date | null;
    };
  };

  it("[#228] confirms a Local deployment and records receipt + audit", async () => {
    const created = await api
      .get(RequestDeploymentService, { strict: false })
      .requestDeployment(userCtx(userId), {
        projectId,
        runId: m1Ids.run128,
        artifactId: m1Ids.escrowArtifact,
        environmentId: m1Ids.localEnvironment,
        constructorArgs: [hardhatAccount0Address],
        valueWei: 0n,
      });
    if (!created.ok) throw new Error(JSON.stringify(created.error));
    const id = created.value.id;

    await expect.poll(async () => (await read(id)).status, { timeout: 30_000 }).toBe("confirmed");
    expect(await read(id)).toMatchObject({
      status: "confirmed",
      stage: null,
      registry_sync_status: "sync_pending",
    });

    const txRows = await db.db.execute(
      sql`SELECT receipt_status, confirmations FROM deploy.transactions WHERE deployment_id = ${id}`,
    );
    expect(txRows.rows[0]).toMatchObject({ receipt_status: "success", confirmations: "1" });
  }, 90_000);
});
