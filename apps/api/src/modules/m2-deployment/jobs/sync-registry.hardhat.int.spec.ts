// End-to-end registration on hardhat-node (TST-12): request -> submit -> confirm -> sync-registry.
// Skipped when CHAINOPS_LOCAL_RPC_URL is unset.
import { type Address, type DeploymentAttemptId, sha256OfStoredBytes } from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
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
import { escrowAbi } from "../../../../test/support/m1/hardhat-artifacts.js";
import { demoGovernanceStep } from "../../../../test/support/m4/demo-governance.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import {
  escrowArtifactRef,
  hardhatAccount0Address,
  m1Ids,
} from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { AppModule } from "../../../app.module.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { startWorker } from "../../../worker.js";
import { RequestDeploymentService } from "../application/request-deployment.service.js";

const rpcUrl = process.env.CHAINOPS_LOCAL_RPC_URL;
const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = "019ae000-0000-7000-8000-000000024401";

describe.skipIf(!rpcUrl)("register confirmed contract on hardhat-node (#244 / #259)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let storage: string;
  let api: INestApplicationContext;
  let worker: INestApplicationContext;
  let db: DatabaseService;
  let chain: ReturnType<typeof createPublicClient>;

  beforeAll(async () => {
    chain = createPublicClient({ transport: http(rpcUrl) });
    database = await startTestDatabase();
    storage = await mkdtemp(join(tmpdir(), "chainops-244-"));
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
      // Store creation bytecode that returns 1 byte of runtime code so eth_getCode is non-empty.
      const artifactBytes = new TextEncoder().encode(
        JSON.stringify({
          _format: "hh-sol-artifact-1",
          contractName: escrowArtifactRef.contractName,
          sourceName: escrowArtifactRef.sourcePath,
          abi: escrowAbi,
          bytecode: "0x6001600c60003960016000f300",
          deployedBytecode: "0x00",
        }),
      );
      const sha256 = sha256OfStoredBytes(artifactBytes);
      const storageKey = `artifacts/${projectId}/${sha256}`;
      await mkdir(join(storage, "artifacts", projectId), { recursive: true });
      await writeFile(join(storage, storageKey), artifactBytes);
      await tx.execute(sql`
        UPDATE pipeline.artifacts
        SET storage_key = ${storageKey}, sha256 = ${sha256}, size_bytes = ${artifactBytes.byteLength}
        WHERE project_id = ${projectId} AND id = ${m1Ids.escrowArtifact}
      `);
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

  const readRegistry = async (id: DeploymentAttemptId) => {
    const result = await db.db.execute(
      sql`SELECT address, version, status FROM deploy.registry_entries WHERE deployment_id = ${id}`,
    );
    return result.rows[0] as { address: Address; version: number; status: string } | undefined;
  };

  it("[#259] registered contract address has non-empty bytecode on hardhat-node", async () => {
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

    await expect
      .poll(async () => await readRegistry(id), { timeout: 30_000 })
      .toMatchObject({
        version: 1,
        status: "active",
      });

    const entry = await readRegistry(id);
    const code = await chain.getCode({ address: entry!.address });
    expect(code).toBeTruthy();
    expect(code).not.toBe("0x");
  }, 90_000);
});
