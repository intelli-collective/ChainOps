// HTTP integration tests for GET /api/v1/projects/:projectId/deployments/eligibility and /options (#209).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m1, m3, m4, m5, type ProjectId, type RunId } from "@chainops/contracts";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import {
  ArtifactReadServiceStandIn,
  EnvironmentReadServiceStandIn,
  InMemoryChain,
  RpcClientFactoryStandIn,
  RunReadServiceStandIn,
  escrowArtifactRef,
  m1Ids,
  hardhatAccount0Address,
  localEnvironment,
  mockArtifactRef,
  run128Summary,
  sepoliaEnvironment,
} from "../../../../test/support/stand-ins/m1/index.js";
import { DeploymentGateStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import { PermissionStandIn, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { WatcherReadStandIn } from "../../../../test/support/stand-ins/m3/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail } from "../../../platform/errors/result.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { DeploymentHttpModule } from "../deployment.http.module.js";

const PROJECT_ID = fx.project.chainVault.id;
const OTHER_PROJECT_ID = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const USER_ID = fx.user.developer.id;
const HUMAN_RUN = randomUUID() as RunId;
const AUTO_RUN = randomUUID() as RunId;
const REJECTED_RUN = randomUUID() as RunId;
const NON_MAIN_RUN = randomUUID() as RunId;
const OTHER_RUN = randomUUID() as RunId;

let permissionMode: "allow" | "denied" | "archived" = "allow";
let failSepoliaBalance = false;
let gateReject = false;
let artifactReject = false;
const gate = new DeploymentGateStandIn();

const currentPermissions = () =>
  new PermissionStandIn({
    allow: permissionMode === "allow" ? ["deployment.request"] : [],
    ...(permissionMode === "archived"
      ? { deny: { "deployment.request": "PROJECT_ARCHIVED" } }
      : {}),
  });

const permissions: m5.PermissionService = {
  can: (...args) => currentPermissions().can(...args),
  assertCan: (...args) => currentPermissions().assertCan(...args),
  forJob: (...args) => currentPermissions().forJob(...args),
  evaluateMany: (...args) => currentPermissions().evaluateMany(...args),
};

const callContextFactory: m5.CallContextFactory = {
  fromRequest: () => Promise.resolve(userCtx(USER_ID, PROJECT_ID)),
  forSystem: () => userCtx(USER_ID, PROJECT_ID),
};

const runs = new RunReadServiceStandIn([
  { summary: { ...run128Summary, runId: HUMAN_RUN, projectId: PROJECT_ID, runNumber: 128 } },
  { summary: { ...run128Summary, runId: AUTO_RUN, projectId: PROJECT_ID, runNumber: 129 } },
  { summary: { ...run128Summary, runId: REJECTED_RUN, projectId: PROJECT_ID, runNumber: 130 } },
  {
    summary: {
      ...run128Summary,
      runId: NON_MAIN_RUN,
      projectId: PROJECT_ID,
      runNumber: 131,
      branch: "feat/x",
    },
  },
  { summary: { ...run128Summary, runId: OTHER_RUN, projectId: OTHER_PROJECT_ID, runNumber: 99 } },
]);

const gatedService: m4.DeploymentGate = {
  checkRunForTarget: (ctx, input) =>
    gateReject ? Promise.reject(new Error("Gate unavailable")) : gate.checkRunForTarget(ctx, input),
};

const artifactsBase = new ArtifactReadServiceStandIn({
  artifacts: [
    {
      ref: { ...escrowArtifactRef, runId: HUMAN_RUN },
      abi: [
        {
          type: "constructor",
          stateMutability: "nonpayable",
          inputs: [{ name: "arbiter", type: "address" }],
        },
      ],
      creationBytecode: "0x6080",
    },
    { ref: { ...mockArtifactRef, runId: HUMAN_RUN }, abi: [], creationBytecode: "0x6080" },
  ],
});

const artifacts: m1.ArtifactReadService = {
  listForRun: (ctx, runId) =>
    artifactReject
      ? Promise.reject(new Error("Artifact service unavailable"))
      : artifactsBase.listForRun(ctx, runId),
  get: (ctx, id) => artifactsBase.get(ctx, id),
  getDeployableArtifact: (ctx, id) => artifactsBase.getDeployableArtifact(ctx, id),
};

const baseEnvs = new EnvironmentReadServiceStandIn({
  environments: [
    { ...localEnvironment, projectId: PROJECT_ID },
    { ...sepoliaEnvironment, projectId: PROJECT_ID },
  ],
});

const environments: m1.EnvironmentReadService = {
  getDescriptor: (ctx, id) => baseEnvs.getDescriptor(ctx, id),
  listForProject: (ctx, pid) => baseEnvs.listForProject(ctx, pid),
  getBalance: (ctx, id) =>
    failSepoliaBalance && id === sepoliaEnvironment.id
      ? Promise.resolve(fail("notFound", "M1_RPC_ERROR", "RPC down"))
      : baseEnvs.getBalance(ctx, id),
};

const chain = new InMemoryChain(31337);
chain.balances.set(hardhatAccount0Address, 10_000_000_000_000_000_000n);
const rpcFactory = new RpcClientFactoryStandIn({
  chains: new Map([[localEnvironment.id, chain]]),
});

@Global()
@Module({
  providers: [
    { provide: m3.WATCHER_READ_SERVICE, useValue: new WatcherReadStandIn() },
    { provide: m5.PERMISSION_SERVICE, useValue: permissions },
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: {} },
    { provide: m5.AUDIT_SERVICE, useValue: {} },
    { provide: m5.CALL_CONTEXT_FACTORY, useValue: callContextFactory },
    { provide: m4.DEPLOYMENT_GATE, useValue: gatedService },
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
class WizardTestDepsModule {}

@Module({
  imports: [PlatformModule.forRuntime("api"), WizardTestDepsModule, DeploymentHttpModule],
})
class WizardHttpTestModule {}

describe("Deploy wizard read routes (#209)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";

    app = await NestFactory.create(WizardHttpTestModule, {
      logger: false,
      abortOnError: false,
    });
    await app.get(DatabaseService).withTransaction(seedTenancy);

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

  beforeEach(() => {
    permissionMode = "allow";
    failSepoliaBalance = false;
    gateReject = false;
    artifactReject = false;
    gate.allow(HUMAN_RUN, "local_hardhat");
    gate.allow(HUMAN_RUN, "sepolia");
    gate.allow(AUTO_RUN, "local_hardhat", { approvalSource: "system" });
    gate.deny(AUTO_RUN, "sepolia", ["AUTO_APPROVAL_LOCAL_ONLY"]);
    gate.deny(REJECTED_RUN, "local_hardhat", ["APPROVAL_REJECTED"]);
    gate.deny(REJECTED_RUN, "sepolia", ["APPROVAL_REJECTED"]);
    gate.deny(NON_MAIN_RUN, "local_hardhat", ["NOT_RELEASE_BRANCH"]);
    gate.deny(NON_MAIN_RUN, "sepolia", ["NOT_RELEASE_BRANCH"]);
  });

  it("[AC-209] GET eligibility returns per-target gate answers and omits out-of-project runs", async () => {
    const query = [HUMAN_RUN, AUTO_RUN, REJECTED_RUN, NON_MAIN_RUN, OTHER_RUN].join(",");
    const res = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/deployments/eligibility?runIds=${query}`,
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      runs: Array<{
        runId: string;
        approvalSource: string | null;
        targets: {
          local_hardhat: { allowed: boolean; denialReasons: Array<{ code: string }> };
          sepolia: { allowed: boolean; denialReasons: Array<{ code: string }> };
        };
      }>;
    };

    expect(json.runs.map((r) => r.runId)).toEqual([
      HUMAN_RUN,
      AUTO_RUN,
      REJECTED_RUN,
      NON_MAIN_RUN,
    ]);
    const auto = json.runs.find((r) => r.runId === AUTO_RUN);
    expect(auto?.approvalSource).toBe("system");
    expect(auto?.targets.local_hardhat.allowed).toBe(true);
    expect(auto?.targets.sepolia.allowed).toBe(false);
    expect(auto?.targets.sepolia.denialReasons[0]?.code).toBe("AUTO_APPROVAL_LOCAL_ONLY");
  });

  it("[AC-209] GET options returns run artifacts and environments with decimal balances (null on RPC error)", async () => {
    failSepoliaBalance = true;
    const res = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/deployments/options?runId=${HUMAN_RUN}`,
    );
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      runId: string;
      artifacts: Array<{ contractName: string; kind: string }>;
      environments: Array<{ id: string; balanceWei: string | null }>;
    };
    expect(json.runId).toBe(HUMAN_RUN);
    expect(json.artifacts.map((a) => a.contractName)).toEqual(["Escrow", "MockToken"]);
    expect(json.environments.find((e) => e.id === localEnvironment.id)?.balanceWei).toBe(
      "10000000000000000000",
    );
    expect(json.environments.find((e) => e.id === sepoliaEnvironment.id)?.balanceWei).toBeNull();
  });

  it("[AC-209] enforces deployment.request permission and archived project refusal on both routes", async () => {
    permissionMode = "denied";
    const e1 = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/deployments/eligibility?runIds=${HUMAN_RUN}`,
    );
    expect(e1.status).toBe(403);
    const o1 = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/deployments/options?runId=${HUMAN_RUN}`,
    );
    expect(o1.status).toBe(403);

    permissionMode = "archived";
    const e2 = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/deployments/eligibility?runIds=${HUMAN_RUN}`,
    );
    expect(e2.status).toBe(403);
    const o2 = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/deployments/options?runId=${HUMAN_RUN}`,
    );
    expect(o2.status).toBe(403);
  });

  it("[AC-209] returns 503 PLATFORM_UNAVAILABLE when gate or artifact service rejects", async () => {
    gateReject = true;
    const e = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/deployments/eligibility?runIds=${HUMAN_RUN}`,
    );
    expect(e.status).toBe(503);

    gateReject = false;
    artifactReject = true;
    const o = await fetch(
      `${baseUrl}/projects/${PROJECT_ID}/deployments/options?runId=${HUMAN_RUN}`,
    );
    expect(o.status).toBe(503);
  });

  it("[AC-#212-01] GET constructor returns the inputs; needs deployment.request; unknown artifact is 404", async () => {
    const url = (id: string) =>
      `${baseUrl}/projects/${PROJECT_ID}/deployments/constructor?artifactId=${id}`;
    const ok = await fetch(url(m1Ids.escrowArtifact));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({
      contractName: "Escrow",
      payable: false,
      inputs: [{ name: "arbiter", type: "address" }],
    });

    const missing = await fetch(url("019ae000-0000-7000-8000-0000000007ff"));
    expect(missing.status).toBe(404);

    permissionMode = "denied";
    expect((await fetch(url(m1Ids.escrowArtifact))).status).toBe(403);
    permissionMode = "archived";
    expect((await fetch(url(m1Ids.escrowArtifact))).status).toBe(403);
  });
});
