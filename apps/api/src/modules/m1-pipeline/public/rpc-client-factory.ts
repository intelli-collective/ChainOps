// C-019 — RPC client factory (viem) with ADR-016 in-memory decryption & ADR-021 r6 SSRF check.
import { Inject, Injectable, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  Address,
  BlockHash,
  CallContext,
  EnvironmentId,
  m1,
  Result,
  TxHash,
} from "@chainops/contracts";
import { lookup } from "node:dns/promises";
import { createPublicClient, http, type PublicClient, toHex } from "viem";
import { hardhat, sepolia } from "viem/chains";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import {
  DNS_LOOKUP,
  type DnsLookup,
  isAllowedSepoliaRpcUrl,
} from "../application/environments.service.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";

const TABLE_NAME = "pipeline.environments";
const RPC_TIMEOUT_MS = 10_000;
const MAX_RPC_RESPONSE_BYTES = 1024 * 1024; // 1 MiB (ADR-021 r6.3)

async function boundedFetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  const contentLength = response.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) > MAX_RPC_RESPONSE_BYTES) {
    throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
  }
  if (!response.body) return response;
  const reader = response.body.getReader() as {
    read: () => Promise<{ done: boolean; value?: Uint8Array }>;
    cancel: () => Promise<void>;
  };
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    total += value.byteLength;
    if (total > MAX_RPC_RESPONSE_BYTES) {
      await reader.cancel();
      throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
    }
    chunks.push(value);
  }
  return new Response(Buffer.concat(chunks), {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

function mapRpcError(error: unknown): UnavailableError {
  if (error instanceof UnavailableError) return error;
  const cause = (error as { cause?: unknown } | null)?.cause;
  if (cause instanceof UnavailableError) return cause;
  const err = error as { name?: string; status?: number; shortMessage?: string; details?: string };
  const name = err?.name ?? "";
  if (name === "TimeoutError" || name === "HttpRequestError") {
    if (err?.status === 429) return new UnavailableError("rpc", { code: "M1_RPC_RATE_LIMITED" });
    if (err?.shortMessage?.toLowerCase().includes("timed out")) {
      return new UnavailableError("rpc", { code: "M1_RPC_TIMEOUT" });
    }
    return new UnavailableError("rpc", { code: "M1_RPC_UNREACHABLE" });
  }
  if (err?.status === 429) return new UnavailableError("rpc", { code: "M1_RPC_RATE_LIMITED" });
  return new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
}

async function callRpc<T>(op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (error) {
    throw mapRpcError(error);
  }
}

function isNotFoundRpcError(error: unknown, names: ReadonlyArray<string>): boolean {
  const name = (error as { name?: string } | null)?.name ?? "";
  return names.includes(name);
}

function toReceipt(
  receipt: Awaited<ReturnType<PublicClient["getTransactionReceipt"]>>,
): m1.RpcReceipt {
  return {
    txHash: receipt.transactionHash as TxHash,
    status: receipt.status,
    blockNumber: receipt.blockNumber,
    blockHash: receipt.blockHash as BlockHash,
    contractAddress: (receipt.contractAddress ?? null) as Address | null,
    gasUsed: receipt.gasUsed,
    effectiveGasPriceWei: receipt.effectiveGasPrice,
    from: receipt.from as Address,
    to: (receipt.to ?? null) as Address | null,
  };
}

function toTransaction(tx: Awaited<ReturnType<PublicClient["getTransaction"]>>): m1.RpcTransaction {
  return {
    hash: tx.hash as TxHash,
    from: tx.from as Address,
    to: (tx.to ?? null) as Address | null,
    nonce: BigInt(tx.nonce),
    input: tx.input,
    valueWei: tx.value,
    blockNumber: tx.blockNumber ?? null,
  };
}

function buildDeployClient(environmentId: EnvironmentId, client: PublicClient): m1.DeployRpcClient {
  return {
    purpose: "deploy",
    environmentId,
    getChainId: () => callRpc(() => client.getChainId()),
    getBlockNumber: () => callRpc(() => client.getBlockNumber()),
    getBalance: (address) => callRpc(() => client.getBalance({ address })),
    getPendingTransactionCount: (address) =>
      callRpc(async () =>
        BigInt(await client.getTransactionCount({ address, blockTag: "pending" })),
      ),
    estimateGas: (request) =>
      callRpc(() =>
        client.estimateGas({
          account: request.from,
          data: request.data,
          value: request.valueWei,
        }),
      ),
    getFeeData: () =>
      callRpc(async () => {
        const [block, fees] = await Promise.all([
          client.getBlock({ blockTag: "latest" }),
          client.estimateFeesPerGas(),
        ]);
        return {
          baseFeeWei: block.baseFeePerGas ?? 0n,
          maxPriorityFeePerGasWei: fees.maxPriorityFeePerGas ?? 0n,
        };
      }),
    sendRawTransaction: (raw) =>
      callRpc(
        async () => (await client.sendRawTransaction({ serializedTransaction: raw })) as TxHash,
      ),
    getTransactionReceipt: (hash) =>
      callRpc(async () => {
        try {
          return toReceipt(await client.getTransactionReceipt({ hash }));
        } catch (error) {
          if (isNotFoundRpcError(error, ["TransactionReceiptNotFoundError"])) return null;
          throw error;
        }
      }),
    getTransactionByHash: (hash) =>
      callRpc(async () => {
        try {
          return toTransaction(await client.getTransaction({ hash }));
        } catch (error) {
          if (isNotFoundRpcError(error, ["TransactionNotFoundError"])) return null;
          throw error;
        }
      }),
    getCode: (address, blockNumber) =>
      callRpc(async () => {
        const code = await client.getCode({
          address,
          ...(blockNumber !== undefined ? { blockNumber } : {}),
        });
        return code ?? "0x";
      }),
    getBlockHash: (blockNumber) =>
      callRpc(async () => {
        try {
          const block = await client.getBlock({ blockNumber });
          return (block.hash ?? null) as BlockHash | null;
        } catch (error) {
          if (isNotFoundRpcError(error, ["BlockNotFoundError"])) return null;
          throw error;
        }
      }),
  };
}

function buildMonitorClient(
  environmentId: EnvironmentId,
  client: PublicClient,
): m1.MonitorRpcClient {
  return {
    purpose: "monitor",
    environmentId,
    getChainId: () => callRpc(() => client.getChainId()),
    getBlockNumber: () => callRpc(() => client.getBlockNumber()),
    getBlock: (blockNumber, includeTransactions) =>
      callRpc(async () => {
        try {
          const block = await client.getBlock({ blockNumber, includeTransactions });
          return {
            number: block.number,
            hash: block.hash as BlockHash,
            parentHash: block.parentHash as BlockHash,
            timestamp: block.timestamp,
            transactions: includeTransactions
              ? block.transactions.map((t) => {
                  if (typeof t === "string") {
                    throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
                  }
                  return toTransaction(t);
                })
              : [],
          };
        } catch (error) {
          if (isNotFoundRpcError(error, ["BlockNotFoundError"])) return null;
          throw error;
        }
      }),
    getLogs: (filter) =>
      callRpc(async () => {
        const logs = await client.request({
          method: "eth_getLogs",
          params: [
            {
              address: filter.address,
              fromBlock: toHex(filter.fromBlock),
              toBlock: toHex(filter.toBlock),
              ...(filter.topics !== undefined ? { topics: [...filter.topics] } : {}),
            },
          ],
        });
        return logs.map((log) => {
          // A pending log has no block or transaction position; never invent one (R158-08).
          if (
            log.blockNumber === null ||
            log.blockHash === null ||
            log.transactionHash === null ||
            log.logIndex === null
          ) {
            throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
          }
          return {
            address: log.address as Address,
            topics: log.topics,
            data: log.data,
            blockNumber: BigInt(log.blockNumber),
            blockHash: log.blockHash as BlockHash,
            transactionHash: log.transactionHash as TxHash,
            logIndex: BigInt(log.logIndex),
          };
        });
      }),
    getTransactionByHash: (hash) =>
      callRpc(async () => {
        try {
          return toTransaction(await client.getTransaction({ hash }));
        } catch (error) {
          if (isNotFoundRpcError(error, ["TransactionNotFoundError"])) return null;
          throw error;
        }
      }),
    getTransactionReceipt: (hash) =>
      callRpc(async () => {
        try {
          return toReceipt(await client.getTransactionReceipt({ hash }));
        } catch (error) {
          if (isNotFoundRpcError(error, ["TransactionReceiptNotFoundError"])) return null;
          throw error;
        }
      }),
  };
}

@Injectable()
export class RpcClientFactoryImpl implements m1.RpcClientFactory {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: EnvironmentsRepository,
    private readonly crypto: DataEncryptionService,
    private readonly config: ConfigService,
    @Optional()
    @Inject(DNS_LOOKUP)
    private readonly dnsLookup: DnsLookup = (hostname) => lookup(hostname, { all: true }),
  ) {}

  async clientFor<P extends m1.RpcPurpose>(
    ctx: CallContext,
    environmentId: EnvironmentId,
    purpose: P,
  ): Promise<Result<m1.RpcClientFor<P>>> {
    if (ctx.projectId === undefined) {
      return fail("notFound", "PLATFORM_NOT_FOUND", "Environment not found.");
    }
    const record = await this.db.withTransaction((tx) =>
      this.repo.findWithActiveWalletInTx(tx, environmentId),
    );
    if (!record || record.env.projectId !== ctx.projectId) {
      return fail("notFound", "PLATFORM_NOT_FOUND", "Environment not found.");
    }
    const { env } = record;

    let rpcUrl: string;
    if (env.network === "local_hardhat") {
      rpcUrl = this.config.getOrThrow<string>("CHAINOPS_LOCAL_RPC_URL");
    } else {
      if (!env.rpcUrlCiphertext) {
        throw new UnavailableError("rpc", { code: "M1_RPC_UNREACHABLE" });
      }
      rpcUrl = this.crypto.decrypt(
        "rpc-url",
        { table: TABLE_NAME, column: "rpc_url_ciphertext", rowId: env.id },
        env.rpcUrlCiphertext,
      );
      const allowPrivate = this.config.get<boolean>("CHAINOPS_ALLOW_PRIVATE_RPC") ?? false;
      // ASSUMPTION: DNS/IP pinning is out of scope (ticket #375).
      if (!(await isAllowedSepoliaRpcUrl(rpcUrl, allowPrivate, this.dnsLookup))) {
        throw new UnavailableError("rpc", { code: "M1_RPC_UNREACHABLE" });
      }
    }

    const client = createPublicClient({
      chain: env.network === "local_hardhat" ? hardhat : sepolia,
      transport: http(rpcUrl, {
        timeout: RPC_TIMEOUT_MS,
        retryCount: 0,
        fetchFn: boundedFetch,
        fetchOptions: { redirect: "error" },
      }),
    });

    const built =
      purpose === "deploy"
        ? buildDeployClient(environmentId, client)
        : buildMonitorClient(environmentId, client);
    return ok(built as m1.RpcClientFor<P>);
  }
}
