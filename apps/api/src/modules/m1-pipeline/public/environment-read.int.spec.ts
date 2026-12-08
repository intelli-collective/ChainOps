// C-018 contract suite: environment and wallet reads (ADR-016 rule 5.1, TST-11).
// Runs against both the stand-in and the real EnvironmentReadFacade.
import { ConfigService } from "@nestjs/config";
import type { JobId, m1, m5 } from "@chainops/contracts";
import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import {
  EnvironmentReadServiceStandIn,
  hardhatAccount0Address,
  m1Ids,
} from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";
import { deployerWallets } from "../infra/tables/deployer-wallets.table.js";
import { environments } from "../infra/tables/environments.table.js";
import { EnvironmentReadFacade } from "./environment-read.facade.js";
import { RpcClientFactoryImpl } from "./rpc-client-factory.js";

type EnvironmentReadService = m1.EnvironmentReadService;

const ctx = { ...userCtx(fx.user.developer.id), projectId: fx.project.chainVault.id };

const environmentContract = defineContractSuite<EnvironmentReadService>(
  "EnvironmentReadService",
  (environments) => {
    it("[C-018] lists Local Hardhat and Sepolia with their chain and confirmations", async () => {
      const list = await environments().listForProject(ctx, fx.project.chainVault.id);
      expect(list.map((e) => [e.network, e.chainId, e.confirmations])).toEqual([
        ["local_hardhat", 31337, 1],
        ["sepolia", 11155111, 2],
      ]);
    });

    it("[C-018] the descriptor never contains an RPC URL or key", async () => {
      const result = await environments().getDescriptor(ctx, m1Ids.sepoliaEnvironment);
      if (!result.ok) throw new Error("expected a descriptor");
      const text = JSON.stringify(result.value).toLowerCase();
      expect(text).not.toMatch(/rpc|privatekey|secret/);
    });

    it("[C-018] an environment not in scope is not found", async () => {
      expect(await environments().getDescriptor(ctx, m1Ids.unknownEnvironment)).toMatchObject({
        ok: false,
        error: { code: "PLATFORM_NOT_FOUND" },
      });
    });

    it("[C-018] reads the wallet balance in wei as a bigint", async () => {
      const result = await environments().getBalance(ctx, m1Ids.localEnvironment);
      expect(result.ok).toBe(true);
      if (result.ok) expect(typeof result.value.balanceWei).toBe("bigint");
    });
  },
);

environmentContract("stand-in", () => new EnvironmentReadServiceStandIn());

let rollbackFixture: RollbackFixture | undefined;
let rpcServer: Server | undefined;
let rpcUrl = "";

beforeAll(async () => {
  rpcServer = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const payload = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        id: number;
        method: string;
      };
      const result = payload.method === "eth_chainId" ? "0x7a69" : "0x8ac7230489e80000";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: payload.id, result }));
    });
  });
  await new Promise<void>((resolve) => rpcServer!.listen(0, "127.0.0.1", resolve));
  rpcUrl = `http://127.0.0.1:${(rpcServer.address() as AddressInfo).port}`;

  rollbackFixture = await openRollbackTx();
  const tx = rollbackFixture.tx;
  await seedTenancy(tx);
  await tx.insert(environments).values([
    {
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
    },
    {
      id: m1Ids.sepoliaEnvironment,
      projectId: fx.project.chainVault.id,
      name: "Sepolia",
      network: "sepolia",
      chainId: 11155111n,
      rpcUrlCiphertext: "v1.k1.placeholder-ciphertext",
      explorerUrl: "https://sepolia.etherscan.io",
      confirmations: 2,
      deployRuleSummary: "Human approval required on the run",
      isWatcherAutoStart: true,
      connectionStatus: "reachable",
      createdByUserId: fx.user.pm.id,
    },
  ]);
  await tx.insert(deployerWallets).values([
    {
      environmentId: m1Ids.localEnvironment,
      projectId: fx.project.chainVault.id,
      address: hardhatAccount0Address,
      generation: 1,
      keySource: "builtin",
      status: "active",
    },
    {
      environmentId: m1Ids.sepoliaEnvironment,
      projectId: fx.project.chainVault.id,
      address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
      generation: 1,
      keySource: "generated",
      status: "active",
    },
  ]);
});

afterAll(async () => {
  await rollbackFixture?.rollback();
  if (rpcServer) {
    await new Promise<void>((resolve, reject) =>
      rpcServer!.close((err) => (err ? reject(err) : resolve())),
    );
  }
});

environmentContract("real", () => {
  const tx = rollbackFixture?.tx;
  if (!tx) throw new Error("Rollback transaction not open");
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  const config = new ConfigService({
    CHAINOPS_INSTALL_ID: "00000000-0000-4000-8000-000000000000",
    CHAINOPS_DATA_KEY: randomBytes(32).toString("base64"),
    CHAINOPS_LOCAL_RPC_URL: rpcUrl,
    CHAINOPS_ALLOW_PRIVATE_RPC: false,
  });
  const repo = new EnvironmentsRepository();
  const rpcFactory = new RpcClientFactoryImpl(
    db,
    repo,
    new DataEncryptionService(config),
    config,
    () => Promise.resolve([{ address: "93.184.216.34" }]),
  );
  const notifications: m5.NotificationService = {
    publishInTx: () => Promise.resolve("job-1" as JobId),
  };
  return new EnvironmentReadFacade(db, repo, rpcFactory, notifications);
});

it("[C-018] stand-in flags a Sepolia wallet below 0.02 ETH", async () => {
  const environments = new EnvironmentReadServiceStandIn({
    balancesWei: { [m1Ids.sepoliaEnvironment]: 10n ** 16n },
  });
  expect(await environments.getBalance(ctx, m1Ids.sepoliaEnvironment)).toMatchObject({
    ok: true,
    value: { lowBalanceFlagged: true },
  });
});
