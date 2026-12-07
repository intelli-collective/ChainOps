// C-019 contract suite: RPC client factory (ADR-016 rule 5.2, TST-11, TST-12).
// Runs against the in-memory stand-in, the real RpcClientFactoryImpl, and hardhat-node when CHAINOPS_LOCAL_RPC_URL is set.
import { ConfigService } from "@nestjs/config";
import type { m1 } from "@chainops/contracts";
import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import {
  hardhatAccount0Address,
  m1Ids,
  RpcClientFactoryStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";
import { environments } from "../infra/tables/environments.table.js";
import { RpcClientFactoryImpl } from "./rpc-client-factory.js";

type RpcClientFactory = m1.RpcClientFactory;

const ctx = { ...userCtx(fx.user.developer.id), projectId: fx.project.chainVault.id };

const rpcContract = defineContractSuite<RpcClientFactory>("RpcClientFactory", (rpc) => {
  it("[C-019] gives a deploy client bound to the environment and its chain", async () => {
    const result = await rpc().clientFor(ctx, m1Ids.localEnvironment, "deploy");
    if (!result.ok) throw new Error("expected a client");
    expect(result.value).toMatchObject({
      purpose: "deploy",
      environmentId: m1Ids.localEnvironment,
    });
    expect(await result.value.getChainId()).toBe(31337);
  });

  it("[C-019] a monitor client has no send method", async () => {
    const result = await rpc().clientFor(ctx, m1Ids.localEnvironment, "monitor");
    if (!result.ok) throw new Error("expected a client");
    expect(result.value.purpose).toBe("monitor");
    expect("sendRawTransaction" in result.value).toBe(false);
  });

  it("[C-019] never exposes the RPC URL", async () => {
    const result = await rpc().clientFor(ctx, m1Ids.localEnvironment, "deploy");
    if (!result.ok) throw new Error("expected a client");
    expect(
      Object.values(result.value).some((v) => typeof v === "string" && /^https?:/.test(v)),
    ).toBe(false);
  });

  it("[C-019] an environment not in scope is not found", async () => {
    expect(await rpc().clientFor(ctx, m1Ids.unknownEnvironment, "deploy")).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
  });
});

rpcContract("stand-in", () => new RpcClientFactoryStandIn());

let rollbackFixture: RollbackFixture | undefined;
let rpcServer: Server | undefined;
let localRpcUrl = "";

beforeAll(async () => {
  rpcServer = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const payload = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { id: number };
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: payload.id, result: "0x7a69" }));
    });
  });
  await new Promise<void>((resolve) => rpcServer!.listen(0, "127.0.0.1", resolve));
  localRpcUrl = `http://127.0.0.1:${(rpcServer.address() as AddressInfo).port}`;

  rollbackFixture = await openRollbackTx();
  const tx = rollbackFixture.tx;
  await seedTenancy(tx);
  await tx.insert(environments).values({
    id: m1Ids.localEnvironment,
    projectId: fx.project.chainVault.id,
    name: "Local Hardhat",
    network: "local_hardhat",
    chainId: 31337n,
    rpcUrlCiphertext: null,
    explorerUrl: null,
    confirmations: 1,
    deployRuleSummary: "System or human approval on the run",
    isWatcherAutoStart: true,
    connectionStatus: "reachable",
    createdByUserId: fx.user.pm.id,
  });
});

afterAll(async () => {
  await rollbackFixture?.rollback();
  if (rpcServer) {
    await new Promise<void>((resolve, reject) =>
      rpcServer!.close((err) => (err ? reject(err) : resolve())),
    );
  }
});

rpcContract("real", () => {
  const tx = rollbackFixture?.tx;
  if (!tx) throw new Error("Rollback transaction not open");
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  const config = new ConfigService({
    CHAINOPS_INSTALL_ID: "00000000-0000-4000-8000-000000000000",
    CHAINOPS_DATA_KEY: randomBytes(32).toString("base64"),
    CHAINOPS_LOCAL_RPC_URL: localRpcUrl,
    CHAINOPS_ALLOW_PRIVATE_RPC: false,
  });
  return new RpcClientFactoryImpl(
    db,
    new EnvironmentsRepository(),
    new DataEncryptionService(config),
    config,
    () => Promise.resolve([{ address: "93.184.216.34" }]),
  );
});

it("[C-019] stand-in records raw transactions and returns their hash", async () => {
  const rpc = new RpcClientFactoryStandIn();
  const result = await rpc.clientFor(ctx, m1Ids.localEnvironment, "deploy");
  if (!result.ok) throw new Error("expected a client");
  const hash = await result.value.sendRawTransaction("0x02c0");
  expect(hash).toMatch(/^0x[0-9a-f]{64}$/);
  expect(rpc.chains.get(m1Ids.localEnvironment)?.sentRawTransactions).toEqual(["0x02c0"]);
});

// TST-12: hardhat-node only, never Sepolia. Skipped when the test env has no hardhat-node.
describe.skipIf(!process.env.CHAINOPS_LOCAL_RPC_URL)("hardhat-node", () => {
  it("[C-019] reads chain 31337 and account #0's balance", async () => {
    const result = await RpcClientFactoryStandIn.fromTestEnv().clientFor(
      ctx,
      m1Ids.localEnvironment,
      "deploy",
    );
    if (!result.ok) throw new Error("expected a client");
    expect(await result.value.getChainId()).toBe(31337);
    expect(await result.value.getBalance(hardhatAccount0Address)).toBeGreaterThan(0n);
  });
});
