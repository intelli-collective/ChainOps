// HTTP integration tests for GET /api/v1/projects/:projectId/deployments (T-M2-003).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type Address,
  type ArtifactId,
  type DeploymentAttemptId,
  type EnvironmentId,
  m1,
  m3,
  m4,
  m5,
  type ProjectId,
  type RunId,
  type TxHash,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedOtherOrganizationProject,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { requestContextProviders } from "../../../../test/support/m5/request-context.providers.js";
import { PermissionStandIn } from "../../../../test/support/stand-ins/m5/index.js";
import { WatcherReadStandIn } from "../../../../test/support/stand-ins/m3/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { DeploymentHttpModule } from "../deployment.http.module.js";
import { deployments } from "../infra/tables/deployments.table.js";
import { transactions } from "../infra/tables/transactions.table.js";

const PROJECT_ID = fx.project.chainVault.id;
const OTHER_PROJECT_ID = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const USER_ID = fx.user.pm.id;
const WALLET = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266" as Address;
const TX_HASH = `0x${"1".repeat(64)}` as TxHash;

let allowView = true;
let sessionUserId = USER_ID;

const permissions = {
  can: (...args: Parameters<m5.PermissionService["can"]>) =>
    new PermissionStandIn({ allow: allowView ? ["project.view"] : [] }).can(...args),
  assertCan: (...args: Parameters<m5.PermissionService["assertCan"]>) =>
    new PermissionStandIn({ allow: allowView ? ["project.view"] : [] }).assertCan(...args),
  forJob: (...args: Parameters<m5.PermissionService["forJob"]>) =>
    new PermissionStandIn().forJob(...args),
  evaluateMany: (...args: Parameters<m5.PermissionService["evaluateMany"]>) =>
    new PermissionStandIn({ allow: allowView ? ["project.view"] : [] }).evaluateMany(...args),
} satisfies m5.PermissionService;

@Global()
@Module({
  providers: [
    { provide: m3.WATCHER_READ_SERVICE, useValue: new WatcherReadStandIn() },
    { provide: m5.PERMISSION_SERVICE, useValue: permissions },
    ...requestContextProviders(() => sessionUserId),
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: {} },
    { provide: m5.AUDIT_SERVICE, useValue: {} },
    { provide: m4.DEPLOYMENT_GATE, useValue: {} },
    { provide: m1.RUN_READ_SERVICE, useValue: {} },
    { provide: m1.ARTIFACT_READ_SERVICE, useValue: {} },
    { provide: m1.ENVIRONMENT_READ_SERVICE, useValue: {} },
    { provide: m1.RPC_CLIENT_FACTORY, useValue: {} },
  ],
  exports: [
    m3.WATCHER_READ_SERVICE,
    m5.PERMISSION_SERVICE,
    m5.CALL_CONTEXT_FACTORY,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.AUDIT_SERVICE,
    m4.DEPLOYMENT_GATE,
    m1.RUN_READ_SERVICE,
    m1.ARTIFACT_READ_SERVICE,
    m1.ENVIRONMENT_READ_SERVICE,
    m1.RPC_CLIENT_FACTORY,
  ],
})
class DeploymentTestDepsModule {}

@Module({
  imports: [PlatformModule.forRuntime("api"), DeploymentTestDepsModule, DeploymentHttpModule],
})
class DeploymentHttpTestModule {}

describe("GET /api/v1/projects/:projectId/deployments (T-M2-003)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let baseUrl: string;
  let deploymentId: DeploymentAttemptId;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";

    app = await NestFactory.create(DeploymentHttpTestModule, {
      logger: false,
      abortOnError: false,
    });
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedOtherOrganizationProject(tx, OTHER_PROJECT_ID);
      const configId = randomUUID();
      const runId = randomUUID() as RunId;
      const artifactId = randomUUID() as ArtifactId;
      const environmentId = randomUUID() as EnvironmentId;
      const walletId = randomUUID();
      const sha256 = "a".repeat(64);
      await tx.execute(sql`
        INSERT INTO pipeline.pipeline_configs (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
        VALUES (${configId}, ${PROJECT_ID}, 1, './', 'npm ci', 'npx hardhat compile', 'npx hardhat test', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.pipeline_runs (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
        VALUES (${runId}, ${PROJECT_ID}, 1, 'manual', 'main', ${configId}, 'corr-http', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.artifacts (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
        VALUES (${artifactId}, ${runId}, ${PROJECT_ID}, 'Escrow', 'contracts/Escrow.sol', 'deployable', 'artifact-key', ${sha256}, 100, '0.8.28', '{}'::jsonb)
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
        VALUES (${environmentId}, ${PROJECT_ID}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
        VALUES (${walletId}, ${environmentId}, ${PROJECT_ID}, ${WALLET}, 1, 'builtin', 'active')
      `);
      const [dep] = await tx
        .insert(deployments)
        .values({
          projectId: PROJECT_ID,
          runId,
          artifactId,
          artifactSha256: sha256,
          environmentId,
          network: "local_hardhat",
          chainId: 31337n,
          walletId,
          walletAddress: WALLET,
          walletGeneration: 1,
          contractName: "Escrow",
          constructorArgs: [],
          valueWei: 1_000_000_000_000_000n,
          gasLimit: 500_000n,
          maxFeePerGasWei: 2_000_000_000n,
          maxPriorityFeePerGasWei: 1_000_000_000n,
          maxCostWei: 2_000_000_000_000_000n,
          requestedByUserId: USER_ID,
          status: "confirmed",
          stage: null,
          nonce: 0n,
          rawSignedTx: "0x02f8deadbeef",
          txHash: TX_HASH,
          registrySyncStatus: "registered",
          correlationId: "corr-http",
        })
        .returning();
      deploymentId = dep!.id;
      await tx.insert(transactions).values({
        deploymentId,
        projectId: PROJECT_ID,
        environmentId,
        chainId: 31337n,
        txHash: TX_HASH,
        signerAddress: WALLET,
        nonce: 0n,
        blockNumber: 10n,
        receiptStatus: "success",
      });
    });

    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    baseUrl = `${await app.getUrl()}/api/v1`;
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-T-M2-003] lists and fetches deployment detail with decimal string wei, enforces project scope and permission", async () => {
    allowView = true;
    sessionUserId = USER_ID;

    const listRes = await fetch(`${baseUrl}/projects/${PROJECT_ID}/deployments`);
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as { items: Array<Record<string, unknown>> };
    expect(listBody.items).toHaveLength(1);
    expect(listBody.items[0]).toMatchObject({
      id: deploymentId,
      chainId: "31337",
      status: "confirmed",
    });
    expect(JSON.stringify(listBody)).not.toContain("0x02f8deadbeef");

    const detailRes = await fetch(`${baseUrl}/projects/${PROJECT_ID}/deployments/${deploymentId}`);
    expect(detailRes.status).toBe(200);
    const detailBody = (await detailRes.json()) as Record<string, unknown>;
    expect(detailBody).toMatchObject({
      id: deploymentId,
      valueWei: "1000000000000000",
      gasLimit: "500000",
      transaction: { txHash: TX_HASH, blockNumber: "10" },
    });
    expect(JSON.stringify(detailBody)).not.toContain("0x02f8deadbeef");

    // Wrong project scope returns 404 (PLATFORM_NOT_FOUND).
    const otherRes = await fetch(
      `${baseUrl}/projects/${OTHER_PROJECT_ID}/deployments/${deploymentId}`,
    );
    expect(otherRes.status).toBe(404);
    const otherListRes = await fetch(`${baseUrl}/projects/${OTHER_PROJECT_ID}/deployments`);
    expect(otherListRes.status).toBe(404);

    // Permission denied for project.view returns 404 (API-06).
    allowView = false;
    const deniedRes = await fetch(`${baseUrl}/projects/${PROJECT_ID}/deployments`);
    expect(deniedRes.status).toBe(404);
  });

  it("[AC-#215] filters by status and network, sorts, and keeps the order stable across pages", async () => {
    allowView = true;
    sessionUserId = USER_ID;
    const db = app.get(DatabaseService);
    const created = await db.withTransaction(async (tx) => {
      const [base] = await tx
        .select()
        .from(deployments)
        .where(sql`id = ${deploymentId}`);
      const make = async (over: Partial<typeof deployments.$inferInsert>) => {
        const rest: Partial<typeof base> = { ...base };
        delete rest.id;
        const [row] = await tx
          .insert(deployments)
          .values({ ...(rest as typeof deployments.$inferInsert), txHash: null, ...over })
          .returning();
        return row!.id;
      };
      return {
        failedSepolia: await make({
          status: "failed",
          stage: null,
          network: "sepolia",
          chainId: 11155111n,
          failureReason: "reverted",
          createdAt: new Date("2030-01-02T00:00:00.000Z"),
        }),
        confirmedLocalNewer: await make({ createdAt: new Date("2030-01-03T00:00:00.000Z") }),
        confirmedLocalSameTime: await make({ createdAt: new Date("2030-01-03T00:00:00.000Z") }),
      };
    });
    const get = async (query: string) => {
      const res = await fetch(`${baseUrl}/projects/${PROJECT_ID}/deployments?${query}`);
      expect(res.status).toBe(200);
      return (await res.json()) as { items: Array<{ id: string }>; nextCursor: string | null };
    };

    expect((await get("status=failed")).items.map((i) => i.id)).toEqual([created.failedSepolia]);
    expect((await get("network=sepolia")).items.map((i) => i.id)).toEqual([created.failedSepolia]);
    expect((await get("status=failed&network=local_hardhat")).items).toEqual([]);
    expect((await get("status=confirmed&network=local_hardhat")).items).toHaveLength(3);

    const every = (await get("limit=100")).items.map((i) => i.id);
    expect(every).toHaveLength(4);
    const oldest = (await get("sort=oldest&limit=100")).items.map((i) => i.id);
    expect(oldest).toEqual([...every].reverse());

    for (const sort of ["newest", "oldest"]) {
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const next: { items: Array<{ id: string }>; nextCursor: string | null } = await get(
          `sort=${sort}&limit=1${cursor ? `&cursor=${cursor}` : ""}`,
        );
        seen.push(...next.items.map((i) => i.id));
        cursor = next.nextCursor;
      } while (cursor);
      expect(seen).toEqual(sort === "newest" ? every : oldest);
    }

    for (const bad of ["status=bogus", "network=mainnet", "sort=random"]) {
      const res = await fetch(`${baseUrl}/projects/${PROJECT_ID}/deployments?${bad}`);
      expect(res.status).toBe(400);
    }
    // Another project never leaks into a filtered list.
    const other = await fetch(`${baseUrl}/projects/${OTHER_PROJECT_ID}/deployments?status=failed`);
    expect(other.status).toBe(404);
  }, 30_000);

  it("[S-01] a user outside the project's organization gets 404 for list and detail", async () => {
    allowView = true;
    sessionUserId = "019ae000-0000-7000-8000-0000000001fe" as typeof sessionUserId;
    try {
      for (const path of ["", `/${deploymentId}`]) {
        const response = await fetch(`${baseUrl}/projects/${PROJECT_ID}/deployments${path}`);
        expect(response.status).toBe(404);
        expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });
      }
    } finally {
      sessionUserId = USER_ID;
      allowView = true;
    }
  });
});
