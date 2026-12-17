// End-to-end registration on hardhat-node (TST-12): request -> submit -> confirm -> sync-registry.
// Skipped when CHAINOPS_LOCAL_RPC_URL is unset.
import { type Address, type DeploymentAttemptId, sha256OfStoredBytes } from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { WatchersHandler } from "../src/modules/m3-monitoring/jobs/watchers.handler.js";
import { WatcherRuntimeService } from "../src/modules/m3-monitoring/application/watcher-runtime.service.js";
import { m2, type InitWatcherPayload } from "@chainops/contracts";
import { EventEmitter } from "node:events";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPublicClient, http } from "viem";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "./support/db/global-setup.js";
import { fx } from "./support/fixtures/index.js";
import { demoArtifactFilesStep, demoReleaseStep } from "./support/m1/demo-release.js";
import { escrowAbi } from "./support/m1/hardhat-artifacts.js";
import { demoGovernanceStep } from "./support/m4/demo-governance.js";
import { seedTenancy } from "./support/m5/permission-real.js";
import { escrowArtifactRef, hardhatAccount0Address, m1Ids } from "./support/stand-ins/m1/index.js";
import { userCtx } from "./support/stand-ins/m5/index.js";
import { AppModule } from "../src/app.module.js";
import { DatabaseService } from "../src/platform/db/database.service.js";
import { QueueService } from "../src/platform/queue/queue.service.js";
import { startWorker } from "../src/worker.js";
import { RequestDeploymentService } from "../src/modules/m2-deployment/application/request-deployment.service.js";

const rpcUrl = process.env.CHAINOPS_LOCAL_RPC_URL;
const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = "019ae000-0000-7000-8000-000000024401";

describe.skipIf(!rpcUrl)(
  "[AC-M3.1.F01-01] real Registry handoff and Local RPC recovery (#205)",
  () => {
    let database: Awaited<ReturnType<typeof startTestDatabase>>;
    let storage: string;
    let proxy: Server;
    let online = true;
    let api: INestApplicationContext;
    let worker: INestApplicationContext;
    let db: DatabaseService;
    let chain: ReturnType<typeof createPublicClient>;

    beforeAll(async () => {
      chain = createPublicClient({ transport: http(rpcUrl) });
      const forward = async (request: IncomingMessage, response: ServerResponse) => {
        if (!online) {
          response.writeHead(503);
          response.end();
          return;
        }
        try {
          const chunks: Buffer[] = [];
          for await (const chunk of request as AsyncIterable<Uint8Array>)
            chunks.push(Buffer.from(chunk));
          const upstream = await fetch(rpcUrl!, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: Buffer.concat(chunks),
          });
          response.writeHead(upstream.status, { "content-type": "application/json" });
          response.end(await upstream.text());
        } catch {
          response.writeHead(503);
          response.end();
        }
      };
      proxy = createServer((request, response) => {
        void forward(request, response);
      });
      await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
      const address = proxy.address();
      if (!address || typeof address === "string") throw new Error("RPC test proxy unavailable");
      vi.stubEnv("CHAINOPS_LOCAL_RPC_URL", "http://127.0.0.1:" + address.port);
      vi.stubEnv("CHAINOPS_WATCHERS_ENABLED", "true");
      vi.stubEnv("CHAINOPS_WATCHER_POLL_LOCAL_SECONDS", "2");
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
      if (proxy)
        await new Promise<void>((resolve, reject) =>
          proxy.close((error) => (error ? reject(error) : resolve())),
        );
      vi.unstubAllEnvs();
    });

    const readRegistry = async (id: DeploymentAttemptId) => {
      const result = await db.db.execute(
        sql`SELECT address, version, status FROM deploy.registry_entries WHERE deployment_id = ${id}`,
      );
      return result.rows[0] as { address: Address; version: number; status: string } | undefined;
    };

    it("[AC-M3.1.F01-01] real handoff creates one watcher and RPC outage recovers without changing M2 status", async () => {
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
      const watcher = async () => {
        const result = await db.db.execute(
          sql`SELECT w.id, w.state FROM monitor.watchers w JOIN deploy.registry_entries r ON r.id = w.registry_entry_id WHERE r.deployment_id = ${id}`,
        );
        return result.rows;
      };
      await expect
        .poll(watcher, { timeout: 45000 })
        .toEqual([expect.objectContaining({ state: "active" })]);
      const first = (await watcher())[0]!;
      const registry = worker.get<m2.RegistryReadService>(m2.REGISTRY_READ_SERVICE, {
        strict: false,
      });
      const releases = await registry.listLatestReleases(userCtx(userId), projectId);
      const release = releases.find(
        (item) => item.environmentId === m1Ids.localEnvironment,
      )!.release;
      if (!release) throw new Error("Registered Local release evidence is missing");
      const jobs = await db.db.execute<{ data: InitWatcherPayload }>(
        sql`SELECT data FROM pgboss.job WHERE name = 'm3.init-watcher' AND data ->> 'deploymentAttemptId' = ${id}`,
      );
      const payload = jobs.rows[0]?.data;
      if (!payload) throw new Error("Original Registry handoff job is missing");
      expect(payload.registryEntryId).toBe(release.registryEntryId);
      const handler = worker.get(WatchersHandler, { strict: false });
      await handler.initialize(payload);
      await handler.initialize(payload);
      expect(await watcher()).toEqual([first]);
      const runtime = worker.get(WatcherRuntimeService, { strict: false });
      expect(runtime.loopCount).toBe(1);
      online = false;
      await expect
        .poll(async () => (await watcher())[0]?.state, { timeout: 90000 })
        .toBe("disconnected");
      const status = await db.db.execute(
        sql`SELECT status, registry_sync_status FROM deploy.deployments WHERE id = ${id}`,
      );
      expect(status.rows).toEqual([{ status: "confirmed", registry_sync_status: "registered" }]);
      online = true;
      await expect.poll(async () => (await watcher())[0]?.state, { timeout: 45000 }).toBe("active");
      await worker.close();
      worker = (await startWorker(new EventEmitter())).app;
      await worker.get(QueueService).start();
      const recoveredRuntime = worker.get(WatcherRuntimeService, { strict: false });
      await expect.poll(() => recoveredRuntime.loopCount, { timeout: 45000 }).toBe(1);
      expect(await watcher()).toEqual([first]);
      // A second real registration must consume the queued supersession stop, not just emit it.
      const next = await api
        .get(RequestDeploymentService, { strict: false })
        .requestDeployment(userCtx(userId), {
          projectId,
          runId: m1Ids.run128,
          artifactId: m1Ids.escrowArtifact,
          environmentId: m1Ids.localEnvironment,
          constructorArgs: [hardhatAccount0Address],
          valueWei: 0n,
        });
      if (!next.ok) throw new Error(JSON.stringify(next.error));
      await expect
        .poll(() => readRegistry(next.value.id), { timeout: 45000 })
        .toMatchObject({ version: 2, status: "active" });
      await expect.poll(async () => (await watcher())[0]?.state, { timeout: 45000 }).toBe("paused");
      const stops = await db.db.execute(
        sql`select pause_reason from monitor.watchers where id = ${first.id}`,
      );
      expect(stops.rows).toEqual([{ pause_reason: "superseded" }]);
      await expect.poll(() => recoveredRuntime.loopCount, { timeout: 45000 }).toBe(1);
      await recoveredRuntime.onApplicationShutdown();
      expect(recoveredRuntime.loopCount).toBe(0);
      await runtime.onApplicationShutdown();
      expect(runtime.loopCount).toBe(0);
      await runtime.reconcile(fx.org.chainOpsTeam.id);
      expect(runtime.loopCount).toBe(0);
    }, 240_000);
  },
);
