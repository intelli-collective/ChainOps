import { ConfigService } from "@nestjs/config";
import type { Address, EnvironmentId, ProjectId } from "@chainops/contracts";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import type { EnvironmentRow, EnvironmentsRepository } from "../infra/environments.repository.js";
import { RpcClientFactoryImpl } from "./rpc-client-factory.js";

const INSTALL_ID = "00000000-0000-4000-8000-000000000000";
const DATA_KEY = randomBytes(32).toString("base64");
const PROJECT_ID = fx.project.chainVault.id;
const OTHER_PROJECT_ID = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const ENV_ID = "019ae000-0000-7000-8000-000000000401" as EnvironmentId;
const SEPOLIA_URL = "https://rpc.example.invalid/v3/<SEPOLIA_RPC_KEY>";

function makeEnvRow(
  overrides: Partial<EnvironmentRow> = {},
  crypto?: DataEncryptionService,
): EnvironmentRow {
  const now = new Date("2026-12-07T00:00:00.000Z");
  const base: EnvironmentRow = {
    id: ENV_ID,
    projectId: PROJECT_ID,
    name: "Local",
    network: "local_hardhat",
    chainId: 31337n,
    rpcUrlCiphertext: null,
    explorerUrl: null,
    confirmations: 1,
    deployRuleSummary: "System or human approval on the run",
    isWatcherAutoStart: true,
    connectionStatus: "reachable",
    connectionCheckedAt: now,
    createdByUserId: fx.user.pm.id,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
  if (base.network === "sepolia" && !base.rpcUrlCiphertext && crypto) {
    return {
      ...base,
      rpcUrlCiphertext: crypto.encrypt(
        "rpc-url",
        { table: "pipeline.environments", column: "rpc_url_ciphertext", rowId: ENV_ID },
        overrides.rpcUrlCiphertext ?? SEPOLIA_URL,
      ),
    };
  }
  return base;
}

function makeFactory(rows: EnvironmentRow[], options: { localUrl?: string; dnsIp?: string } = {}) {
  const config = new ConfigService({
    CHAINOPS_INSTALL_ID: INSTALL_ID,
    CHAINOPS_DATA_KEY: DATA_KEY,
    CHAINOPS_LOCAL_RPC_URL: options.localUrl ?? "http://127.0.0.1:8545",
    CHAINOPS_ALLOW_PRIVATE_RPC: false,
  });
  const crypto = new DataEncryptionService(config);
  const db = {
    withTransaction: <T>(op: (tx: Tx) => Promise<T>) => op({} as Tx),
  } as unknown as DatabaseService;
  const repo = {
    findWithActiveWalletInTx: (_tx: Tx, id: EnvironmentId) => {
      const env = rows.find((r) => r.id === id);
      return Promise.resolve(env ? { env, wallet: undefined } : undefined);
    },
  } as unknown as EnvironmentsRepository;
  const factory = new RpcClientFactoryImpl(db, repo, crypto, config, () =>
    Promise.resolve([{ address: options.dnsIp ?? "93.184.216.34" }]),
  );
  return { factory, crypto };
}

describe("RpcClientFactoryImpl (C-019)", () => {
  it("[C-019] builds deploy and monitor clients without exposing the RPC URL", async () => {
    const server = createServer((_req, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: "0x7a69" }));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const { factory } = makeFactory([makeEnvRow()], {
        localUrl: `http://127.0.0.1:${port}/secret-path`,
      });
      const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };

      const deploy = await factory.clientFor(ctx, ENV_ID, "deploy");
      expect(deploy.ok).toBe(true);
      if (deploy.ok) {
        expect(deploy.value.purpose).toBe("deploy");
        expect(typeof deploy.value.sendRawTransaction).toBe("function");
        expect(JSON.stringify(deploy.value)).not.toContain("secret-path");
        expect(await deploy.value.getChainId()).toBe(31337);
      }

      const monitor = await factory.clientFor(ctx, ENV_ID, "monitor");
      expect(monitor.ok).toBe(true);
      if (monitor.ok) {
        expect(monitor.value.purpose).toBe("monitor");
        expect("sendRawTransaction" in monitor.value).toBe(false);
      }
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });

  it("[C-019] reads transaction details without requesting an oversized full block", async () => {
    const firstHash = `0x${"ab".repeat(32)}`;
    const secondHash = `0x${"cd".repeat(32)}`;
    const calls: Array<{ method: string; params: unknown[] }> = [];
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => {
        const request = JSON.parse(Buffer.concat(chunks).toString()) as {
          id: number;
          method: string;
          params: unknown[];
        };
        calls.push({ method: request.method, params: request.params });
        const block = {
          number: "0x5",
          hash: `0x${"11".repeat(32)}`,
          parentHash: `0x${"22".repeat(32)}`,
          timestamp: "0x64",
          transactions: [firstHash, secondHash],
        };
        const hash = request.params[0] as string;
        const transaction = {
          hash,
          blockHash: block.hash,
          blockNumber: block.number,
          from: `0x${"33".repeat(20)}`,
          to: `0x${"44".repeat(20)}`,
          gas: "0x5208",
          gasPrice: "0x1",
          input: "0x",
          nonce: hash === firstHash ? "0x0" : "0x1",
          transactionIndex: hash === firstHash ? "0x0" : "0x1",
          value: "0x0",
          type: "0x0",
          v: "0x1b",
          r: `0x${"00".repeat(32)}`,
          s: `0x${"00".repeat(32)}`,
        };
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: request.id,
            result: request.method === "eth_getBlockByNumber" ? block : transaction,
          }),
        );
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const { factory } = makeFactory([makeEnvRow()], {
        localUrl: `http://127.0.0.1:${port}`,
      });
      const client = await factory.clientFor(
        { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID },
        ENV_ID,
        "monitor",
      );
      expect(client.ok).toBe(true);
      if (!client.ok) return;
      const block = await client.value.getBlock(5n, true);
      expect(block?.transactions.map((transaction) => transaction.hash)).toEqual([
        firstHash,
        secondHash,
      ]);
      expect(calls.map((call) => call.method)).toEqual([
        "eth_getBlockByNumber",
        "eth_getTransactionByHash",
        "eth_getTransactionByHash",
      ]);
      expect(calls[0]?.params).toEqual(["0x5", false]);
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("[C-019] decrypts Sepolia URL in memory and enforces SSRF rules", async () => {
    const config = new ConfigService({
      CHAINOPS_INSTALL_ID: INSTALL_ID,
      CHAINOPS_DATA_KEY: DATA_KEY,
      CHAINOPS_LOCAL_RPC_URL: "http://127.0.0.1:8545",
      CHAINOPS_ALLOW_PRIVATE_RPC: false,
    });
    const crypto = new DataEncryptionService(config);
    const sepoliaRow = makeEnvRow({ network: "sepolia", chainId: 11155111n }, crypto);

    const { factory: blockedFactory } = makeFactory([sepoliaRow], { dnsIp: "100.64.0.1" });
    const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };
    await expect(blockedFactory.clientFor(ctx, ENV_ID, "deploy")).rejects.toMatchObject({
      code: "M1_RPC_UNREACHABLE",
    });

    const { factory: okFactory } = makeFactory([sepoliaRow], { dnsIp: "93.184.216.34" });
    const clientRes = await okFactory.clientFor(ctx, ENV_ID, "monitor");
    expect(clientRes.ok).toBe(true);
    if (clientRes.ok) {
      expect(JSON.stringify(clientRes.value)).not.toContain("<SEPOLIA_RPC_KEY>");
    }
  });

  it("[C-019] returns PLATFORM_NOT_FOUND when environment is missing, out of scope, or ctx.projectId is undefined", async () => {
    const { factory } = makeFactory([makeEnvRow()]);
    const otherCtx = { ...userCtx(fx.user.developer.id), projectId: OTHER_PROJECT_ID };
    expect(await factory.clientFor(otherCtx, ENV_ID, "deploy")).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });

    const noProjectCtx = { ...userCtx(fx.user.developer.id), projectId: undefined };
    expect(await factory.clientFor(noProjectCtx, ENV_ID, "deploy")).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
  });

  it("[C-019] MonitorRpcClient.getLogs forwards filter.topics and rejects >1 MiB responses with M1_RPC_ERROR", async () => {
    let receivedParams: unknown;
    let oversized = false;
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        if (oversized) {
          res.writeHead(200, { "content-type": "application/json" });
          res.end("x".repeat(1024 * 1024 + 64));
          return;
        }
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
          id: number;
          params?: unknown;
        };
        receivedParams = body.params;
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: [
              {
                address: "0x0000000000000000000000000000000000000001",
                topics: ["0xabc123"],
                data: "0x",
                blockNumber: "0x1",
                blockHash: "0x0000000000000000000000000000000000000000000000000000000000000002",
                transactionHash:
                  "0x0000000000000000000000000000000000000000000000000000000000000003",
                logIndex: "0x0",
              },
            ],
          }),
        );
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const { factory } = makeFactory([makeEnvRow()], {
        localUrl: `http://127.0.0.1:${port}/`,
      });
      const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };
      const res = await factory.clientFor(ctx, ENV_ID, "monitor");
      if (!res.ok) throw new Error("expected monitor client");

      const logs = await res.value.getLogs({
        address: "0x0000000000000000000000000000000000000001" as Address,
        fromBlock: 1n,
        toBlock: 2n,
        topics: ["0xabc123", null],
      });
      expect(logs).toHaveLength(1);
      expect(receivedParams).toEqual([
        {
          address: "0x0000000000000000000000000000000000000001",
          fromBlock: "0x1",
          toBlock: "0x2",
          topics: ["0xabc123", null],
        },
      ]);

      oversized = true;
      await expect(res.value.getChainId()).rejects.toMatchObject({ code: "M1_RPC_ERROR" });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });

  it("[C-019] rejects a streamed >1 MiB response without content-length with M1_RPC_ERROR", async () => {
    const server = createServer((_req, res) => {
      // Chunked transfer: no content-length header, so only the streamed byte count can stop it.
      res.writeHead(200, { "content-type": "application/json" });
      const chunk = "x".repeat(64 * 1024);
      for (let i = 0; i < 17; i += 1) res.write(chunk);
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const { factory } = makeFactory([makeEnvRow()], { localUrl: `http://127.0.0.1:${port}/` });
      const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };
      const res = await factory.clientFor(ctx, ENV_ID, "monitor");
      if (!res.ok) throw new Error("expected monitor client");
      await expect(res.value.getChainId()).rejects.toMatchObject({ code: "M1_RPC_ERROR" });
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });

  it("[C-019] getLogs rejects a pending log instead of inventing its block position", async () => {
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { id: number };
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: [
              {
                address: "0x0000000000000000000000000000000000000001",
                topics: ["0xabc123"],
                data: "0x",
                blockNumber: null,
                blockHash: null,
                transactionHash: null,
                logIndex: null,
              },
            ],
          }),
        );
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = (server.address() as AddressInfo).port;
    try {
      const { factory } = makeFactory([makeEnvRow()], { localUrl: `http://127.0.0.1:${port}/` });
      const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };
      const res = await factory.clientFor(ctx, ENV_ID, "monitor");
      if (!res.ok) throw new Error("expected monitor client");
      await expect(
        res.value.getLogs({
          address: "0x0000000000000000000000000000000000000001" as Address,
          fromBlock: 1n,
          toBlock: 2n,
        }),
      ).rejects.toMatchObject({ code: "M1_RPC_ERROR" });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      );
    }
  });
});
