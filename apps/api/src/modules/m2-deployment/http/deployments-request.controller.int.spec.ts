// HTTP integration tests for POST /api/v1/projects/:projectId/deployments and /preflight (T-M2-004).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type Address,
  type ArtifactId,
  type EnvironmentId,
  type WalletId,
  m1,
  m3,
  m4,
  m5,
  type RunId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import {
  ArtifactReadServiceStandIn,
  EnvironmentReadServiceStandIn,
  InMemoryChain,
  RpcClientFactoryStandIn,
  RunReadServiceStandIn,
  escrowBytecode,
  hardhatAccount0Address,
  localEnvironment,
  run128Summary,
} from "../../../../test/support/stand-ins/m1/index.js";
import { DeploymentGateStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import {
  AuditStandIn,
  PermissionStandIn,
  ProjectLifecycleStandIn,
  userCtx,
} from "../../../../test/support/stand-ins/m5/index.js";
import { WatcherReadStandIn } from "../../../../test/support/stand-ins/m3/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { DeploymentHttpModule } from "../deployment.http.module.js";
import { DeploymentsRepository } from "../infra/deployments.repository.js";
import { deployments } from "../infra/tables/deployments.table.js";

const PROJECT_ID = fx.project.chainVault.id;
const USER_ID = fx.user.developer.id;
const RUN_ID = randomUUID() as RunId;
const ARTIFACT_ID = randomUUID() as ArtifactId;
const ENV_ID = randomUUID() as EnvironmentId;
const WALLET_ID = randomUUID() as WalletId;
const SHA256 = "b".repeat(64);

let allowRequest = true;
let projectLifecycleState: "active" | "archived" = "active";
let failQueue = false;
const gate = new DeploymentGateStandIn();
const audit = new AuditStandIn();
const sentJobs: Array<{ queue: string; payload: unknown }> = [];

const permissions = {
  can: (...args: Parameters<m5.PermissionService["can"]>) =>
    new PermissionStandIn({ allow: allowRequest ? ["deployment.request"] : [] }).can(...args),
  assertCan: (...args: Parameters<m5.PermissionService["assertCan"]>) =>
    new PermissionStandIn({ allow: allowRequest ? ["deployment.request"] : [] }).assertCan(...args),
  forJob: (...args: Parameters<m5.PermissionService["forJob"]>) =>
    new PermissionStandIn().forJob(...args),
  evaluateMany: (...args: Parameters<m5.PermissionService["evaluateMany"]>) =>
    new PermissionStandIn({ allow: allowRequest ? ["deployment.request"] : [] }).evaluateMany(
      ...args,
    ),
} satisfies m5.PermissionService;

const projectLifecycle: m5.ProjectLifecycleService = {
  assertProjectActiveInTx: (tx, ctx, projectId) =>
    new ProjectLifecycleStandIn([[PROJECT_ID, projectLifecycleState]]).assertProjectActiveInTx(
      tx,
      ctx,
      projectId,
    ),
  getLifecycle: (ctx, projectId) =>
    new ProjectLifecycleStandIn([[PROJECT_ID, projectLifecycleState]]).getLifecycle(ctx, projectId),
};

const callContextFactory: m5.CallContextFactory = {
  fromRequest: () => Promise.resolve(userCtx(USER_ID, PROJECT_ID)),
  forSystem: () => userCtx(USER_ID, PROJECT_ID),
};

const chain = new InMemoryChain(31337);
chain.balances.set(hardhatAccount0Address, 10_000_000_000_000_000_000n);

const envDescriptor: m1.EnvironmentDescriptor = {
  ...localEnvironment,
  id: ENV_ID,
  projectId: PROJECT_ID,
  walletId: WALLET_ID,
};

const runs = new RunReadServiceStandIn([
  { summary: { ...run128Summary, runId: RUN_ID, projectId: PROJECT_ID, outcome: "passed" } },
]);

const artifacts = new ArtifactReadServiceStandIn({
  artifacts: [
    {
      ref: {
        artifactId: ARTIFACT_ID,
        runId: RUN_ID,
        contractName: "Escrow",
        sourcePath: "contracts/Escrow.sol",
        kind: "deployable",
        sha256: SHA256 as never,
      },
      abi: [{ type: "constructor", inputs: [{ name: "arbiter", type: "address" }] }],
      creationBytecode: escrowBytecode,
    },
  ],
});

const environments = new EnvironmentReadServiceStandIn({ environments: [envDescriptor] });
const rpcFactory = new RpcClientFactoryStandIn({ chains: new Map([[ENV_ID, chain]]) });
const queue: m1.QueueService = {
  register: () => {},
  onDeadLetter: () => {},
  deleteJob: () => Promise.resolve(),
  providePeriodicPayloads: () => {},
  every: () => {},
  sendInTx: (_tx, queueName, payload) => {
    if (failQueue) return Promise.reject(new Error("queue down"));
    sentJobs.push({ queue: queueName, payload });
    return Promise.resolve(randomUUID() as never);
  },
};

@Global()
@Module({
  providers: [
    { provide: m3.WATCHER_READ_SERVICE, useValue: new WatcherReadStandIn() },
    { provide: m5.PERMISSION_SERVICE, useValue: permissions },
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: projectLifecycle },
    { provide: m5.AUDIT_SERVICE, useValue: audit },
    { provide: m5.CALL_CONTEXT_FACTORY, useValue: callContextFactory },
    { provide: m4.DEPLOYMENT_GATE, useValue: gate },
    { provide: m1.RUN_READ_SERVICE, useValue: runs },
    { provide: m1.ARTIFACT_READ_SERVICE, useValue: artifacts },
    { provide: m1.ENVIRONMENT_READ_SERVICE, useValue: environments },
    { provide: m1.RPC_CLIENT_FACTORY, useValue: rpcFactory },
  ],
  exports: [
    m3.WATCHER_READ_SERVICE,
    m5.PERMISSION_SERVICE,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.AUDIT_SERVICE,
    m5.CALL_CONTEXT_FACTORY,
    m4.DEPLOYMENT_GATE,
    m1.RUN_READ_SERVICE,
    m1.ARTIFACT_READ_SERVICE,
    m1.ENVIRONMENT_READ_SERVICE,
    m1.RPC_CLIENT_FACTORY,
  ],
})
class DeploymentRequestTestDepsModule {}

@Module({
  imports: [
    PlatformModule.forRuntime("api"),
    DeploymentRequestTestDepsModule,
    DeploymentHttpModule,
  ],
})
class DeploymentRequestHttpTestModule {}

describe("POST /api/v1/projects/:projectId/deployments (T-M2-004)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";

    app = await NestFactory.create(DeploymentRequestHttpTestModule, {
      logger: false,
      abortOnError: false,
    });
    vi.spyOn(app.get<m1.QueueService>(m1.QUEUE_SERVICE), "sendInTx").mockImplementation((...args) =>
      queue.sendInTx(...args),
    );

    await app.get(DatabaseService).withTransaction(async (tx) => {
      await seedTenancy(tx);
      const configId = randomUUID();
      await tx.execute(sql`
        INSERT INTO pipeline.pipeline_configs (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
        VALUES (${configId}, ${PROJECT_ID}, 1, './', 'npm ci', 'npx hardhat compile', 'npx hardhat test', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.pipeline_runs (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
        VALUES (${RUN_ID}, ${PROJECT_ID}, 1, 'manual', 'main', ${configId}, 'corr-req', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.artifacts (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
        VALUES (${ARTIFACT_ID}, ${RUN_ID}, ${PROJECT_ID}, 'Escrow', 'contracts/Escrow.sol', 'deployable', 'artifact-req', ${SHA256}, 100, '0.8.28', '{}'::jsonb)
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
        VALUES (${ENV_ID}, ${PROJECT_ID}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${USER_ID})
      `);
      await tx.execute(sql`
        INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
        VALUES (${WALLET_ID}, ${ENV_ID}, ${PROJECT_ID}, ${hardhatAccount0Address}, 1, 'builtin', 'active')
      `);
    });

    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    baseUrl = await app.getUrl();
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  beforeEach(async () => {
    allowRequest = true;
    projectLifecycleState = "active";
    failQueue = false;
    audit.events.length = 0;
    sentJobs.length = 0;
    gate.allow(RUN_ID, "local_hardhat");
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await tx.delete(deployments);
    });
  });

  const validBody = () => ({
    runId: RUN_ID,
    artifactId: ARTIFACT_ID,
    environmentId: ENV_ID,
    constructorArgs: [hardhatAccount0Address],
    valueWei: "0",
  });

  it("[AC-T-M2-004] preflight returns 200 and request creates one deployment attempt + audit + job", async () => {
    const preRes = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments/preflight`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(validBody()),
    });
    expect(preRes.status).toBe(200);
    const preJson = (await preRes.json()) as { gasLimit: string };
    expect(BigInt(preJson.gasLimit)).toBeGreaterThan(0n);

    const res = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": randomUUID(),
      },
      body: JSON.stringify(validBody()),
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { status: string; stage: string; walletAddress: Address };
    expect(body.status).toBe("pending");
    expect(body.stage).toBe("queued");
    expect(audit.events).toHaveLength(1);
    expect(sentJobs).toHaveLength(1);
  });

  it("[AC-T-M2-004] requires valid UUID Idempotency-Key header", async () => {
    const res = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(validBody()),
    });
    expect(res.status).toBe(400);
  });

  it("[AC-#212-03] POST preflight refuses an estimate above the gas cap with GAS_LIMIT_EXCEEDED", async () => {
    const before = chain.gasEstimate;
    chain.gasEstimate = 25_000_001n;
    try {
      const res = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments/preflight`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(validBody()),
      });
      expect(res.status).toBe(409);
      const json = (await res.json()) as { code: string; denialReasons: Array<{ code: string }> };
      expect(json.code).toBe("M2_PREFLIGHT_FAILED");
      expect(json.denialReasons.map((r) => r.code)).toContain("GAS_LIMIT_EXCEEDED");
    } finally {
      chain.gasEstimate = before;
    }
  });

  it("[AC-#212-04] POST preflight names the bad constructor argument in the reason", async () => {
    const res = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments/preflight`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...validBody(), constructorArgs: ["not-an-address"] }),
    });
    expect(res.status).toBe(409);
    const json = (await res.json()) as {
      denialReasons: Array<{ code: string; message: string }>;
    };
    const reason = json.denialReasons.find((r) => r.code === "CONSTRUCTOR_ARGS_INVALID");
    expect(reason?.message).toMatch(/^Argument 1 \(\w+, address\): /);
  });

  it("[AC-T-M2-004] returns 409 M2_PREFLIGHT_FAILED with gate denial reasons", async () => {
    gate.deny(RUN_ID, "local_hardhat", ["APPROVAL_PENDING", "POLICY_BLOCKED"]);
    const res = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": randomUUID(),
      },
      body: JSON.stringify(validBody()),
    });
    expect(res.status).toBe(409);
    const json = (await res.json()) as { code: string; denialReasons: Array<{ code: string }> };
    expect(json.code).toBe("M2_PREFLIGHT_FAILED");
    expect(json.denialReasons.map((r) => r.code)).toEqual(["APPROVAL_PENDING", "POLICY_BLOCKED"]);
  });

  it("[AC-T-M2-004] returns 403 when permission is denied and 409 when project is archived", async () => {
    allowRequest = false;
    const denied = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": randomUUID(),
      },
      body: JSON.stringify(validBody()),
    });
    expect(denied.status).toBe(403);

    allowRequest = true;
    projectLifecycleState = "archived";
    const archived = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": randomUUID(),
      },
      body: JSON.stringify(validBody()),
    });
    expect(archived.status).toBe(409);
    const archivedJson = (await archived.json()) as { code: string };
    expect(archivedJson.code).toBe("M5_PROJECT_ARCHIVED");
  });

  it("[AC-T-M2-004] rolls back deployment row when queue enqueue fails in the transaction", async () => {
    failQueue = true;
    const res = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": randomUUID(),
      },
      body: JSON.stringify(validBody()),
    });
    expect(res.status).toBe(500);
    const rows = await app
      .get(DatabaseService)
      .withTransaction((tx) => tx.select().from(deployments));
    expect(rows).toHaveLength(0);
  });

  it("[AC-T-M2-004] double submit without IdempotencyInterceptor rejects second attempt with WALLET_BUSY", async () => {
    const first = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": randomUUID(),
      },
      body: JSON.stringify(validBody()),
    });
    expect(first.status).toBe(201);

    const second = await fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "idempotency-key": randomUUID(),
      },
      body: JSON.stringify(validBody()),
    });
    expect(second.status).toBe(409);
    const json = (await second.json()) as { code: string; denialReasons: Array<{ code: string }> };
    expect(json.code).toBe("M2_PREFLIGHT_FAILED");
    expect(json.denialReasons.map((r) => r.code)).toContain("WALLET_BUSY");
  });

  it("[BR-019] two requests that both pass the check still create one attempt", async () => {
    const repo = app.get(DeploymentsRepository, { strict: false });
    const send = () =>
      fetch(`${baseUrl}/api/v1/projects/${PROJECT_ID}/deployments`, {
        method: "POST",
        headers: { "content-type": "application/json", "Idempotency-Key": randomUUID() },
        body: JSON.stringify({
          runId: RUN_ID,
          artifactId: ARTIFACT_ID,
          environmentId: ENV_ID,
          constructorArgs: [hardhatAccount0Address],
          valueWei: "0",
        }),
      });
    expect((await send()).status).toBe(201);
    // As if the first request had not committed yet when the second one checked.
    const stale = vi.spyOn(repo, "hasUnresolvedForWalletInTx").mockResolvedValue(false);

    const second = await send();

    // Without this, the ordinary pre-check would answer the same 409.
    expect(stale).toHaveBeenCalled();
    stale.mockRestore();
    expect(second.status).toBe(409);
    const json = (await second.json()) as { denialReasons: Array<{ code: string }> };
    expect(json.denialReasons.map((r) => r.code)).toContain("WALLET_BUSY");
  });
});
