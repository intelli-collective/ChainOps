// HTTP integration tests for POST and GET /api/v1/orgs/:orgId/projects/:projectId/environments (T-M1-025, #177).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m5 } from "@chainops/contracts";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import {
  AuditStandIn,
  CallContextFactoryStandIn,
  MembersDirectoryStandIn,
  PermissionStandIn,
  NotificationStandIn,
  ProjectLifecycleStandIn,
} from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import {
  CHAIN_ID_PROBE,
  type ChainIdProbe,
  DNS_LOOKUP,
  type DnsLookup,
} from "../application/environments.service.js";
import { deployerWallets } from "../infra/tables/deployer-wallets.table.js";
import { environments } from "../infra/tables/environments.table.js";
import { PipelineHttpModule } from "../pipeline.http.module.js";
import { INSTALL_SESSION_RESOLVER } from "./github-install.controller.js";

const ORG_ID = fx.org.chainOpsTeam.id;
const PROJECT_ID = fx.project.chainVault.id;
const SEPOLIA_RPC_URL = "https://rpc.example.invalid/v3/<SEPOLIA_RPC_KEY>";

let allowEdit = true;
let allowView = true;

const allowed = (): m5.PermissionAction[] => {
  const actions: m5.PermissionAction[] = [];
  if (allowEdit) actions.push("environment.edit");
  if (allowView) actions.push("project.view");
  return actions;
};
let mockedChainId = 11155111n;

const permissions = {
  can: (...args: Parameters<m5.PermissionService["can"]>) =>
    new PermissionStandIn({ allow: allowed() }).can(...args),
  assertCan: (...args: Parameters<m5.PermissionService["assertCan"]>) =>
    new PermissionStandIn({ allow: allowed() }).assertCan(...args),
  forJob: (...args: Parameters<m5.PermissionService["forJob"]>) =>
    new PermissionStandIn().forJob(...args),
  evaluateMany: (...args: Parameters<m5.PermissionService["evaluateMany"]>) =>
    new PermissionStandIn({ allow: allowed() }).evaluateMany(...args),
} satisfies m5.PermissionService;

const probe: ChainIdProbe = {
  readChainId: () => Promise.resolve(mockedChainId),
};

const dnsLookup: DnsLookup = () => Promise.resolve([{ address: "93.184.216.34" }]);

@Global()
@Module({
  providers: [
    { provide: m5.PERMISSION_SERVICE, useValue: permissions },
    // RunsController (T-M1-022) is in the same HTTP module.
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: new ProjectLifecycleStandIn() },
    { provide: m5.MEMBERS_DIRECTORY, useValue: new MembersDirectoryStandIn() },
    { provide: m5.CALL_CONTEXT_FACTORY, useValue: new CallContextFactoryStandIn() },
    { provide: m5.AUDIT_SERVICE, useValue: new AuditStandIn() },
    { provide: m5.NOTIFICATION_SERVICE, useValue: new NotificationStandIn() },
    { provide: CHAIN_ID_PROBE, useValue: probe },
    { provide: DNS_LOOKUP, useValue: dnsLookup },
    {
      provide: INSTALL_SESSION_RESOLVER,
      useValue: () => ({ userId: fx.user.pm.id, sessionId: "http-session-env" }),
    },
  ],
  exports: [
    m5.PERMISSION_SERVICE,
    m5.CALL_CONTEXT_FACTORY,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.MEMBERS_DIRECTORY,
    m5.AUDIT_SERVICE,
    m5.NOTIFICATION_SERVICE,
    CHAIN_ID_PROBE,
    DNS_LOOKUP,
    INSTALL_SESSION_RESOLVER,
  ],
})
class EnvTestDepsModule {}

@Module({
  imports: [PlatformModule.forRuntime("api"), EnvTestDepsModule, PipelineHttpModule],
})
class EnvHttpTestModule {}

describe("POST /api/v1/orgs/:orgId/projects/:projectId/environments (T-M1-025)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let baseUrl: string;

  const postEnv = (body: unknown) =>
    fetch(baseUrl, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify(body),
    });

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";

    app = await NestFactory.create(EnvHttpTestModule, { logger: false, abortOnError: false });
    // Sepolia create enqueues m1.generate-wallet (T-M1-026); main.ts starts the queue the same way.
    await app.get(QueueService).start();
    await app.get(DatabaseService).withTransaction(seedTenancy);
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    baseUrl = `${await app.getUrl()}/api/v1/orgs/${ORG_ID}/projects/${PROJECT_ID}/environments`;
  });

  beforeEach(async () => {
    allowEdit = true;
    allowView = true;
    mockedChainId = 11155111n;
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await tx.delete(deployerWallets);
      await tx.delete(environments);
    });
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-T-M1-025] returns 201 without rpcUrl, 409 on wrong chain ID, 403 on denied role, and 400 on extra fields", async () => {
    const okRes = await postEnv({
      name: "Sepolia",
      network: "sepolia",
      rpcUrl: SEPOLIA_RPC_URL,
    });
    expect(okRes.status).toBe(201);
    const okText = await okRes.text();
    expect(okText).not.toContain(SEPOLIA_RPC_URL);
    expect(okText).not.toContain("<SEPOLIA_RPC_KEY>");
    expect(JSON.parse(okText)).toMatchObject({
      name: "Sepolia",
      network: "sepolia",
      chainId: "11155111",
      confirmations: 2,
    });

    mockedChainId = 1n;
    const wrongChain = await postEnv({
      name: "WrongSepolia",
      network: "sepolia",
      rpcUrl: SEPOLIA_RPC_URL,
    });
    expect(wrongChain.status).toBe(409);
    expect(((await wrongChain.json()) as { code: string }).code).toBe("M1_ENVIRONMENT_WRONG_CHAIN");

    allowEdit = false;
    const denied = await postEnv({ name: "Denied", network: "local_hardhat" });
    expect(denied.status).toBe(403);
    expect(((await denied.json()) as { code: string }).code).toBe("M5_FORBIDDEN");

    allowEdit = true;
    const extraField = await postEnv({ name: "Bad", network: "local_hardhat", extra: 1 });
    expect(extraField.status).toBe(400);
  });

  it("[AC-T-M1-025] refuses an http: explorer URL for Sepolia (T-20) but accepts it for Local", async () => {
    const httpSepolia = await postEnv({
      name: "SepoliaHttpExplorer",
      network: "sepolia",
      rpcUrl: SEPOLIA_RPC_URL,
      explorerUrl: "http://sepolia.etherscan.io",
    });
    expect(httpSepolia.status).toBe(400);
    expect(((await httpSepolia.json()) as { code: string }).code).toBe(
      "PLATFORM_VALIDATION_FAILED",
    );
    const saved = await app
      .get(DatabaseService)
      .withTransaction((tx) => tx.select().from(environments));
    expect(saved).toHaveLength(0);

    const httpsSepolia = await postEnv({
      name: "SepoliaHttpsExplorer",
      network: "sepolia",
      rpcUrl: SEPOLIA_RPC_URL,
      explorerUrl: "https://sepolia.etherscan.io",
    });
    expect(httpsSepolia.status).toBe(201);

    mockedChainId = 31337n;
    const httpLocal = await postEnv({
      name: "LocalHttpExplorer",
      network: "local_hardhat",
      explorerUrl: "http://localhost:8545",
    });
    expect(httpLocal.status).toBe(201);
  });

  it("[AC-177-01] lists environments with connection state and wallet, and never returns the RPC URL", async () => {
    await postEnv({ name: "Sepolia", network: "sepolia", rpcUrl: SEPOLIA_RPC_URL });
    mockedChainId = 31337n;
    await postEnv({ name: "Local Hardhat", network: "local_hardhat" });

    const res = await fetch(baseUrl, { headers: { "sec-fetch-site": "same-origin" } });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain(SEPOLIA_RPC_URL);
    expect(text).not.toContain("rpc.example.invalid");
    expect(text).not.toContain("<SEPOLIA_RPC_KEY>");
    expect(text).not.toContain("rpcUrlCiphertext");
    const { items } = JSON.parse(text) as {
      items: Array<{
        name: string;
        connectionStatus: string;
        walletAddress: string | null;
        rpcUrlStored: boolean;
      }>;
    };
    expect(items.map((e) => e.name)).toEqual(["Sepolia", "Local Hardhat"]);
    expect(items[0]).toMatchObject({ connectionStatus: "reachable", rpcUrlStored: true });
    expect(items[1]).toMatchObject({
      connectionStatus: "reachable",
      rpcUrlStored: false,
      walletAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
    });
  });

  it("[AC-177-02] a reader can list but not create, and a non-reader gets 403", async () => {
    allowEdit = false;
    expect((await fetch(baseUrl)).status).toBe(200);
    expect((await postEnv({ name: "Nope", network: "local_hardhat" })).status).toBe(403);

    allowView = false;
    expect((await fetch(baseUrl)).status).toBe(403);
  });
});
