// HTTP integration tests for GET /api/v1/projects/:projectId/registry (M2.4.F01/F02, #244).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type Address,
  type ArtifactId,
  type BlockHash,
  type DeploymentAttemptId,
  type EnvironmentId,
  type IsoUtcString,
  m1,
  m3,
  m4,
  m5,
  type ProjectId,
  type RegistryEntryId,
  type RunId,
  type TxHash,
  type WatcherId,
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
import { registryEntries } from "../infra/tables/registry-entries.table.js";

const PROJECT_ID = fx.project.chainVault.id;
const OTHER_PROJECT_ID = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const USER_ID = fx.user.pm.id;
const WALLET = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266" as Address;
const TX_HASH = `0x${"1".repeat(64)}` as TxHash;
const TX_HASH_2 = `0x${"2".repeat(64)}` as TxHash;
const BLOCK_HASH = `0x${"b".repeat(64)}` as BlockHash;

let allowView = true;
let sessionUserId = USER_ID;
let artifactFails = false;

const permissions = {
  can: (...args: Parameters<m5.PermissionService["can"]>) =>
    new PermissionStandIn({ allow: allowView ? ["project.view"] : [] }).can(...args),
  assertCan: (...args: Parameters<m5.PermissionService["assertCan"]>) =>
    new PermissionStandIn({ allow: allowView ? ["project.view"] : [] }).assertCan(...args),
  forJob: (...args: Parameters<m5.PermissionService["forJob"]>) =>
    new PermissionStandIn().forJob(...args),
  evaluateMany: (...args: Parameters<m5.PermissionService["evaluateMany"]>) =>
    new PermissionStandIn({ allow: allowView ? ["project.view"] : [] }).evaluateMany(...args),
};

@Global()
@Module({
  providers: [
    {
      provide: m3.WATCHER_READ_SERVICE,
      useValue: new WatcherReadStandIn([
        [
          "019ae000-0000-7000-8000-000000000a01" as RegistryEntryId,
          {
            watcherId: "019ae000-0000-7000-8000-000000000b01" as WatcherId,
            state: "active",
            pauseReason: null,
            lastIndexedBlock: null,
            lagBlocks: null,
            updatedAt: "2026-10-26T14:33:00.000Z" as IsoUtcString,
          },
        ],
      ]),
    },
    { provide: m5.PERMISSION_SERVICE, useValue: permissions },
    {
      provide: m1.RUN_READ_SERVICE,
      useValue: {
        getEvidence: () => Promise.reject(new Error("unused")),
        getRunSummaries: (_ctx: unknown, runIds: ReadonlyArray<RunId>) =>
          Promise.resolve(
            new Map(
              runIds.map((runId) => [
                runId,
                {
                  runId,
                  projectId: PROJECT_ID,
                  runNumber: 128,
                  status: "finished",
                  outcome: "passed",
                  branch: "main",
                  commitSha: "a3f9c2e111111111111111111111111111111111",
                  trigger: "manual",
                  triggeredByUserId: USER_ID,
                  createdAt: "2026-10-26T14:20:00.000Z",
                  finishedAt: "2026-10-26T14:25:00.000Z",
                  durationMs: 300_000,
                },
              ]),
            ),
          ),
      },
    },
    {
      provide: m1.ARTIFACT_READ_SERVICE,
      useValue: {
        listForRun: () => Promise.resolve({ ok: true, value: [] }),
        get: (_ctx: unknown, artifactId: ArtifactId) => {
          if (artifactFails) {
            return Promise.resolve({
              ok: false,
              error: { category: "notFound", code: "PLATFORM_NOT_FOUND", message: "missing" },
            });
          }
          return Promise.resolve({
            ok: true,
            value: {
              ref: {
                artifactId,
                runId: "019ae000-0000-7000-8000-000000000701" as RunId,
                contractName: "Escrow",
                sourcePath: "contracts/Escrow.sol",
                kind: "deployable",
                sha256: "a".repeat(64),
              },
              abi: [{ type: "constructor", inputs: [{ name: "arbiter", type: "address" }] }],
              compilerVersion: "0.8.28",
              sizeBytes: 1200,
            },
          });
        },
        getDeployableArtifact: () => Promise.reject(new Error("unused")),
      },
    },
    { provide: m1.ENVIRONMENT_READ_SERVICE, useValue: {} },
    { provide: m1.RPC_CLIENT_FACTORY, useValue: {} },
    { provide: m4.DEPLOYMENT_GATE, useValue: {} },
    { provide: m5.AUDIT_SERVICE, useValue: {} },
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: {} },
    ...requestContextProviders(() => sessionUserId),
  ],
  exports: [
    m3.WATCHER_READ_SERVICE,
    m5.PERMISSION_SERVICE,
    m1.RUN_READ_SERVICE,
    m1.ARTIFACT_READ_SERVICE,
    m1.ENVIRONMENT_READ_SERVICE,
    m1.RPC_CLIENT_FACTORY,
    m4.DEPLOYMENT_GATE,
    m5.AUDIT_SERVICE,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.CALL_CONTEXT_FACTORY,
  ],
})
class TestBoundaryModule {}

@Module({ imports: [PlatformModule.forRuntime("api"), TestBoundaryModule, DeploymentHttpModule] })
class TestAppModule {}

describe("GET /api/v1/projects/:projectId/registry (#244)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let baseUrl: string;
  let entryId: RegistryEntryId;
  let secondEntryId: RegistryEntryId;
  let otherEntryId: RegistryEntryId;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    app = await NestFactory.create(TestAppModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    baseUrl = `${await app.getUrl()}/api/v1`;

    await app.get(DatabaseService).withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedOtherOrganizationProject(tx, OTHER_PROJECT_ID);

      const configId = randomUUID();
      const runId = randomUUID() as RunId;
      const artifactId = randomUUID() as ArtifactId;
      const envId = randomUUID() as EnvironmentId;
      const walletId = randomUUID();
      const depId = randomUUID() as DeploymentAttemptId;
      const secondDepId = randomUUID() as DeploymentAttemptId;
      entryId = "019ae000-0000-7000-8000-000000000a01" as RegistryEntryId;
      secondEntryId = "019ae000-0000-7000-8000-000000000a03" as RegistryEntryId;

      const otherConfigId = randomUUID();
      const otherRunId = randomUUID() as RunId;
      const otherArtifactId = randomUUID() as ArtifactId;
      const otherEnvId = randomUUID() as EnvironmentId;
      const otherWalletId = randomUUID();
      const otherDepId = randomUUID() as DeploymentAttemptId;
      otherEntryId = "019ae000-0000-7000-8000-000000000a02" as RegistryEntryId;

      const sha = "a".repeat(64);
      await tx.execute(sql`
        INSERT INTO pipeline.pipeline_configs (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
        VALUES
          (${configId}, ${PROJECT_ID}, 1, './', 'npm ci', 'npx hardhat compile', 'npx hardhat test', ${USER_ID}),
          (${otherConfigId}, ${OTHER_PROJECT_ID}, 1, './', 'npm ci', 'npx hardhat compile', 'npx hardhat test', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.pipeline_runs (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
        VALUES
          (${runId}, ${PROJECT_ID}, 128, 'manual', 'main', ${configId}, 'corr-reg-http', ${USER_ID}),
          (${otherRunId}, ${OTHER_PROJECT_ID}, 1, 'manual', 'main', ${otherConfigId}, 'corr-reg-http-2', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.artifacts (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
        VALUES
          (${artifactId}, ${runId}, ${PROJECT_ID}, 'Escrow', 'contracts/Escrow.sol', 'deployable', 'key-1', ${sha}, 100, '0.8.28', '{}'::jsonb),
          (${otherArtifactId}, ${otherRunId}, ${OTHER_PROJECT_ID}, 'Other', 'contracts/Other.sol', 'deployable', 'key-2', ${sha}, 100, '0.8.28', '{}'::jsonb)
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
        VALUES
          (${envId}, ${PROJECT_ID}, 'Sepolia', 'sepolia', 11155111, 2, 'Human', ${USER_ID}),
          (${otherEnvId}, ${OTHER_PROJECT_ID}, 'Local', 'local_hardhat', 31337, 0, 'System', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
        VALUES
          (${walletId}, ${envId}, ${PROJECT_ID}, ${WALLET}, 1, 'builtin', 'active'),
          (${otherWalletId}, ${otherEnvId}, ${OTHER_PROJECT_ID}, ${WALLET}, 1, 'builtin', 'active')
      `);
      await tx.insert(deployments).values([
        {
          id: depId,
          projectId: PROJECT_ID,
          runId,
          artifactId,
          artifactSha256: sha,
          environmentId: envId,
          network: "sepolia",
          chainId: 11155111n,
          walletId,
          walletAddress: WALLET,
          walletGeneration: 1,
          contractName: "Escrow",
          constructorArgs: [],
          valueWei: 0n,
          gasLimit: 500_000n,
          maxFeePerGasWei: 20_000_000_000n,
          maxPriorityFeePerGasWei: 1_000_000_000n,
          maxCostWei: 10_000_000_000_000_000n,
          status: "confirmed",
          txHash: TX_HASH,
          nonce: 0n,
          registrySyncStatus: "registered",
          confirmedAt: new Date("2026-10-26T14:31:00.000Z"),
          requestedByUserId: USER_ID,
          correlationId: "corr-reg-http",
        },
        {
          id: secondDepId,
          projectId: PROJECT_ID,
          runId,
          artifactId,
          artifactSha256: sha,
          environmentId: envId,
          network: "sepolia",
          chainId: 11155111n,
          walletId,
          walletAddress: WALLET,
          walletGeneration: 1,
          contractName: "Token",
          constructorArgs: [],
          valueWei: 0n,
          gasLimit: 500_000n,
          maxFeePerGasWei: 20_000_000_000n,
          maxPriorityFeePerGasWei: 1_000_000_000n,
          maxCostWei: 10_000_000_000_000_000n,
          status: "confirmed",
          txHash: `0x${"3".repeat(64)}` as TxHash,
          nonce: 1n,
          registrySyncStatus: "registered",
          confirmedAt: new Date("2026-10-25T10:00:00.000Z"),
          requestedByUserId: USER_ID,
          correlationId: "corr-reg-http-3",
        },
        {
          id: otherDepId,
          projectId: OTHER_PROJECT_ID,
          runId: otherRunId,
          artifactId: otherArtifactId,
          artifactSha256: sha,
          environmentId: otherEnvId,
          network: "local_hardhat",
          chainId: 31337n,
          walletId: otherWalletId,
          walletAddress: WALLET,
          walletGeneration: 1,
          contractName: "Other",
          constructorArgs: [],
          valueWei: 0n,
          gasLimit: 500_000n,
          maxFeePerGasWei: 20_000_000_000n,
          maxPriorityFeePerGasWei: 1_000_000_000n,
          maxCostWei: 10_000_000_000_000_000n,
          status: "confirmed",
          txHash: TX_HASH_2,
          nonce: 0n,
          registrySyncStatus: "registered",
          requestedByUserId: USER_ID,
          correlationId: "corr-reg-http-2",
        },
      ]);
      await tx.insert(registryEntries).values([
        {
          id: entryId,
          projectId: PROJECT_ID,
          deploymentId: depId,
          runId,
          artifactId,
          environmentId: envId,
          network: "sepolia",
          chainId: 11155111n,
          contractName: "Escrow",
          version: 1,
          address: "0x1111111111111111111111111111111111111111" as Address,
          txHash: TX_HASH,
          deployBlockNumber: 7842311n,
          deployBlockHash: BLOCK_HASH,
          status: "active",
          registeredAt: new Date("2026-10-26T14:32:00.000Z"),
        },
        {
          id: secondEntryId,
          projectId: PROJECT_ID,
          deploymentId: secondDepId,
          runId,
          artifactId,
          environmentId: envId,
          network: "sepolia",
          chainId: 11155111n,
          contractName: "Token",
          version: 1,
          address: "0x3333333333333333333333333333333333333333" as Address,
          txHash: `0x${"3".repeat(64)}` as TxHash,
          deployBlockNumber: 7842100n,
          deployBlockHash: BLOCK_HASH,
          status: "active",
          registeredAt: new Date("2026-10-25T10:01:00.000Z"),
        },
        {
          id: otherEntryId,
          projectId: OTHER_PROJECT_ID,
          deploymentId: otherDepId,
          runId: otherRunId,
          artifactId: otherArtifactId,
          environmentId: otherEnvId,
          network: "local_hardhat",
          chainId: 31337n,
          contractName: "Other",
          version: 1,
          address: "0x2222222222222222222222222222222222222222" as Address,
          txHash: TX_HASH_2,
          deployBlockNumber: 12n,
          deployBlockHash: BLOCK_HASH,
          status: "active",
        },
      ]);
    });
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-#244] lists registry entries and returns contract detail with ABI and decimal string numbers", async () => {
    allowView = true;
    artifactFails = false;
    sessionUserId = USER_ID;

    const listRes = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry`);
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      items: Array<Record<string, unknown>>;
      nextCursor: string | null;
    };
    expect(listBody.items).toHaveLength(2);
    expect(listBody.nextCursor).toBeNull();
    expect(listBody.items[0]).toMatchObject({
      id: entryId,
      contractName: "Escrow",
      version: 1,
      chainId: "11155111",
      status: "active",
      linkedRelease: { runNumber: 128 },
      watcher: { kind: "state", state: "active", pauseReason: null },
    });
    expect(listBody.items[1]).toMatchObject({
      id: secondEntryId,
      watcher: { kind: "not_monitored" },
    });

    // Cursor pagination with limit=1
    const page1Res = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry?limit=1`);
    expect(page1Res.status).toBe(200);
    const page1 = (await page1Res.json()) as {
      items: Array<Record<string, unknown>>;
      nextCursor: string | null;
    };
    expect(page1.items.map((i) => i.id)).toEqual([entryId]);
    expect(page1.nextCursor).not.toBeNull();

    const page2Res = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/registry?limit=1&cursor=${encodeURIComponent(page1.nextCursor!)}`,
    );
    expect(page2Res.status).toBe(200);
    const page2 = (await page2Res.json()) as {
      items: Array<Record<string, unknown>>;
      nextCursor: string | null;
    };
    expect(page2.items.map((i) => i.id)).toEqual([secondEntryId]);
    expect(page2.nextCursor).toBeNull();

    const badCursor = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry?cursor=not-valid`);
    expect(badCursor.status).toBe(400);

    const detailRes = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry/${entryId}`);
    expect(detailRes.status).toBe(200);
    const detail = (await detailRes.json()) as Record<string, unknown>;
    expect(detail).toMatchObject({
      id: entryId,
      deployBlockNumber: "7842311",
      confirmedAt: "2026-10-26T14:31:00.000Z",
      compilerVersion: "0.8.28",
      watcher: { kind: "state", state: "active", pauseReason: null },
      abi: [{ type: "constructor", inputs: [{ name: "arbiter", type: "address" }] }],
    });
  });

  it("[AC-#244] still returns entry with abi: null when C-017 get() fails", async () => {
    allowView = true;
    artifactFails = true;
    const res = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry/${entryId}`);
    expect(res.status).toBe(200);
    const detail = (await res.json()) as Record<string, unknown>;
    expect(detail.id).toBe(entryId);
    expect(detail.abi).toBeNull();
  });

  it("[AC-#244] returns PLATFORM_NOT_FOUND when entry belongs to a different project or caller is an outsider", async () => {
    allowView = true;
    const crossProject = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry/${otherEntryId}`);
    expect(crossProject.status).toBe(404);
    expect(await crossProject.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });

    allowView = false;
    const outsiderList = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry`);
    expect(outsiderList.status).toBe(404);
    expect(await outsiderList.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });

    const outsiderDetail = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry/${entryId}`);
    expect(outsiderDetail.status).toBe(404);
    expect(await outsiderDetail.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });
  });

  it("[TST-09] archived project still answers read-only registry routes", async () => {
    allowView = true;
    artifactFails = false;
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await tx.execute(
        sql`UPDATE platform.projects SET archived_at = now() WHERE id = ${PROJECT_ID}`,
      );
    });
    const res = await fetch(`${baseUrl}/projects/${PROJECT_ID}/registry`);
    expect(res.status).toBe(200);
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await tx.execute(
        sql`UPDATE platform.projects SET archived_at = NULL WHERE id = ${PROJECT_ID}`,
      );
    });
  });
});
