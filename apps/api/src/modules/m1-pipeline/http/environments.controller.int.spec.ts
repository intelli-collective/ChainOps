// HTTP integration tests for POST and GET /api/v1/orgs/:orgId/projects/:projectId/environments (T-M1-025, #177).
import { createServer, type Server } from "node:http";
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m4, m5 } from "@chainops/contracts";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { GovernanceServiceStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import {
  AuditStandIn,
  CallContextFactoryStandIn,
  MembersDirectoryStandIn,
  PermissionStandIn,
  NotificationStandIn,
  ProjectLifecycleStandIn,
} from "../../../../test/support/stand-ins/m5/index.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import {
  CHAIN_ID_PROBE,
  type ChainIdProbe,
  RPC_INSPECTOR,
  type RpcInspector,
} from "../infra/rpc/rpc-probes.js";
import { DNS_LOOKUP, type DnsLookup } from "../infra/rpc/rpc-url-policy.js";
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

// When set, every probe and inspector call fails with this RPC code (a dead URL).
let rpcFailureCode: "M1_RPC_UNREACHABLE" | "M1_RPC_TIMEOUT" | undefined;
let mockedBalance = 1_000_000_000_000_000_000n;
const audit = new AuditStandIn();

const probe: ChainIdProbe = {
  readChainId: () =>
    rpcFailureCode
      ? Promise.reject(new UnavailableError("rpc", { code: rpcFailureCode }))
      : Promise.resolve(mockedChainId),
};

const inspector: RpcInspector = {
  readBlockNumber: () =>
    rpcFailureCode
      ? Promise.reject(new UnavailableError("rpc", { code: rpcFailureCode }))
      : Promise.resolve(1234n),
  readBalance: () => Promise.resolve(mockedBalance),
};

// A tiny JSON-RPC node for the fixed Local URL, so the balance route runs through the real facade.
let localNode: Server | undefined;
const startLocalNode = async (): Promise<string> => {
  localNode = createServer((req, res) => {
    let raw = "";
    req.on("data", (c: Buffer) => (raw += c.toString()));
    req.on("end", () => {
      const { id, method } = JSON.parse(raw) as { id: number; method: string };
      const result =
        method === "eth_chainId"
          ? "0x7a69"
          : method === "eth_getBalance"
            ? "0xde0b6b3a7640000"
            : "0x1";
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ jsonrpc: "2.0", id, result }));
    });
  });
  await new Promise<void>((resolve) => localNode!.listen(0, "127.0.0.1", resolve));
  const address = localNode.address() as { port: number };
  return `http://127.0.0.1:${address.port}`;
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
    { provide: m5.AUDIT_SERVICE, useValue: audit },
    { provide: m5.NOTIFICATION_SERVICE, useValue: new NotificationStandIn() },
    // RunFinalizeService now lives in the shared PipelineModule (#241), which
    // PipelineHttpModule imports, so M4's hook must resolve even in this unrelated suite.
    { provide: m4.GOVERNANCE_SERVICE, useValue: new GovernanceServiceStandIn() },
    { provide: CHAIN_ID_PROBE, useValue: probe },
    { provide: DNS_LOOKUP, useValue: dnsLookup },
    { provide: RPC_INSPECTOR, useValue: inspector },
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
    m4.GOVERNANCE_SERVICE,
    CHAIN_ID_PROBE,
    DNS_LOOKUP,
    RPC_INSPECTOR,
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
    process.env.CHAINOPS_LOCAL_RPC_URL = await startLocalNode();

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
    rpcFailureCode = undefined;
    mockedBalance = 1_000_000_000_000_000_000n;
    audit.events.length = 0;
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
      localNode?.close();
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

  // --- #201: edit, test connection, balance ---
  const NEW_RPC_URL = "https://rpc2.example.invalid/v3/<SEPOLIA_RPC_KEY_2>";
  const json = { "content-type": "application/json", "sec-fetch-site": "same-origin" };
  const create = async (body: unknown) => (await postEnv(body)).json() as Promise<{ id: string }>;
  const patchEnv = (id: string, body: unknown) =>
    fetch(`${baseUrl}/${id}`, { method: "PATCH", headers: json, body: JSON.stringify(body) });
  const testEnv = (id: string) =>
    fetch(`${baseUrl}/${id}/test-connection`, { method: "POST", headers: json });
  const sepolia = () => create({ name: "Sepolia", network: "sepolia", rpcUrl: SEPOLIA_RPC_URL });
  const rows = () =>
    app.get(DatabaseService).withTransaction((tx) => tx.select().from(environments));

  it("[AC-201-01] changing the RPC URL succeeds, stores it encrypted, audits field names only, never returns it", async () => {
    const env = await sepolia();
    const before = (await rows())[0]!.rpcUrlCiphertext;
    const res = await patchEnv(env.id, { rpcUrl: NEW_RPC_URL });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain("rpc2.example.invalid");
    expect(text).not.toContain("<SEPOLIA_RPC_KEY_2>");
    expect(JSON.parse(text)).toMatchObject({ rpcUrlStored: true, connectionStatus: "reachable" });
    const after = (await rows())[0]!.rpcUrlCiphertext;
    expect(after).not.toBe(before);
    expect(after).not.toContain("rpc2.example.invalid");
    const changed = audit.events.filter((e) => e.action === "m1.environment.changed");
    expect(changed).toHaveLength(1);
    expect(changed[0]!.details).toEqual({ environmentId: env.id, changedFields: ["rpcUrl"] });
    expect(JSON.stringify(changed)).not.toContain("rpc2.example.invalid");
  });

  it("[AC-201-02] edits name, explorer and watcher; a no-op edit writes no audit event", async () => {
    const env = await sepolia();
    const res = await patchEnv(env.id, {
      name: "Sepolia 2",
      explorerUrl: "https://sepolia.etherscan.io",
      watcherAutoStart: false,
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ name: "Sepolia 2", watcherAutoStart: false });
    const changed = audit.events.filter((e) => e.action === "m1.environment.changed");
    expect(changed[0]!.details).toEqual({
      environmentId: env.id,
      changedFields: ["name", "explorerUrl", "watcherAutoStart"],
    });
    audit.events.length = 0;
    expect((await patchEnv(env.id, { name: "Sepolia 2" })).status).toBe(200);
    expect(audit.events).toHaveLength(0);
  });

  it("[AC-201-03] refuses a wrong chain, an unsafe URL, a Local URL change, network change, empty body, duplicate name", async () => {
    const env = await sepolia();
    const other = await create({ name: "Other", network: "sepolia", rpcUrl: SEPOLIA_RPC_URL });
    mockedChainId = 1n;
    const wrong = await patchEnv(env.id, { rpcUrl: NEW_RPC_URL });
    expect(wrong.status).toBe(409);
    expect(((await wrong.json()) as { code: string }).code).toBe("M1_ENVIRONMENT_WRONG_CHAIN");
    mockedChainId = 11155111n;
    for (const rpcUrl of ["http://rpc.example.invalid/x", "https://localhost/x"]) {
      const bad = await patchEnv(env.id, { rpcUrl });
      expect(bad.status).toBe(400);
      expect(((await bad.json()) as { code: string }).code).toBe("M1_ENVIRONMENT_RPC_URL_REJECTED");
    }
    expect((await patchEnv(env.id, { network: "local_hardhat" })).status).toBe(400);
    expect((await patchEnv(env.id, {})).status).toBe(400);
    const dup = await patchEnv(other.id, { name: "Sepolia" });
    expect(dup.status).toBe(409);
    expect(((await dup.json()) as { code: string }).code).toBe("M1_ENVIRONMENT_NAME_TAKEN");
    mockedChainId = 31337n;
    const local = await create({ name: "Local", network: "local_hardhat" });
    const localUrl = await patchEnv(local.id, { rpcUrl: NEW_RPC_URL });
    expect(localUrl.status).toBe(400);
    expect(audit.events.filter((e) => e.action === "m1.environment.changed")).toHaveLength(0);
  });

  it("[AC-201-04] test connection shows each check and keeps the status", async () => {
    const env = await sepolia();
    const res = await testEnv(env.id);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain("rpc.example.invalid");
    const body = JSON.parse(text) as {
      status: string;
      checks: Record<string, { ok: boolean; value: string | null }>;
    };
    expect(body.status).toBe("reachable");
    expect(body.checks.chainId).toMatchObject({ ok: true, value: "11155111" });
    expect(body.checks.latestBlock).toMatchObject({ ok: true, value: "1234" });
    expect(body.checks.walletBalance?.ok).toBe(false); // wallet not generated yet in this test (worker not running)
  });

  it("[AC-201-05] a dead URL gives a clear error code and marks the environment unreachable", async () => {
    const env = await sepolia();
    rpcFailureCode = "M1_RPC_UNREACHABLE";
    const started = Date.now();
    const res = await testEnv(env.id);
    expect(Date.now() - started).toBeLessThan(10_000);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      checks: Record<string, { ok: boolean; ran: boolean; errorCode: string | null }>;
    };
    expect(body.status).toBe("unreachable");
    expect(body.checks.chainId).toMatchObject({ ok: false, errorCode: "M1_RPC_UNREACHABLE" });
    expect(body.checks.latestBlock?.ran).toBe(false);
    expect((await rows())[0]!.connectionStatus).toBe("unreachable");

    rpcFailureCode = undefined;
    mockedChainId = 1n;
    const wrong = (await (await testEnv(env.id)).json()) as {
      status: string;
      checks: Record<string, { errorCode: string | null }>;
    };
    expect(wrong.status).toBe("wrong_chain");
    expect(wrong.checks.chainId?.errorCode).toBe("M1_ENVIRONMENT_WRONG_CHAIN");
  });

  it("[AC-201-06] Local test connection reports balance of the built-in wallet, and the balance route returns wei as a string", async () => {
    mockedChainId = 31337n;
    const env = await create({ name: "Local", network: "local_hardhat" });
    const test = (await (await testEnv(env.id)).json()) as {
      status: string;
      checks: Record<string, { ok: boolean; value: string | null }>;
    };
    expect(test.status).toBe("reachable");
    expect(test.checks.walletBalance).toMatchObject({ ok: true, value: "1000000000000000000" });
    const res = await fetch(`${baseUrl}/${env.id}/balance`, { headers: json });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      address: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
      balanceWei: "1000000000000000000",
      lowBalanceFlagged: false,
    });
  });

  it("[AC-201-07] a reader can read the balance but not edit or test; an unknown environment is 404", async () => {
    mockedChainId = 31337n;
    const env = await create({ name: "Local", network: "local_hardhat" });
    allowEdit = false;
    expect((await patchEnv(env.id, { name: "X" })).status).toBe(403);
    expect((await testEnv(env.id)).status).toBe(403);
    expect((await fetch(`${baseUrl}/${env.id}/balance`, { headers: json })).status).toBe(200);
    allowEdit = true;
    const missing = "01900000-0000-7000-8000-000000000000";
    expect((await patchEnv(missing, { name: "X" })).status).toBe(404);
    expect((await testEnv(missing)).status).toBe(404);
    allowView = false;
    expect((await fetch(`${baseUrl}/${env.id}/balance`, { headers: json })).status).toBe(403);
  });
});
