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
import { type PublicClient, toHex } from "viem";
import { hardhat, sepolia } from "viem/chains";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";
import { callRpc, createSafePublicClient } from "../infra/rpc/rpc-client.js";
import {
  DNS_LOOKUP,
  type DnsLookup,
  isAllowedSepoliaRpcUrl,
  rpcPolicyFor,
  systemDnsLookup,
} from "../infra/rpc/rpc-url-policy.js";
import { RPC_TIMEOUT_MS } from "../infra/rpc/safe-rpc-fetch.js";

const TABLE_NAME = "pipeline.environments";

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
          // Full Sepolia blocks may exceed the safe transport's 1 MiB response cap.
          // Read transaction hashes first, then fetch details in small bounded groups.
          const block = await client.getBlock({ blockNumber, includeTransactions: false });
          const transactions: m1.RpcTransaction[] = [];
          if (includeTransactions) {
            const hashes = block.transactions;
            for (let offset = 0; offset < hashes.length; offset += 5) {
              const group = hashes.slice(offset, offset + 5);
              const fetched = await Promise.all(
                group.map((hash) => client.getTransaction({ hash })),
              );
              transactions.push(...fetched.map(toTransaction));
            }
          }
          return {
            number: block.number,
            hash: block.hash as BlockHash,
            parentHash: block.parentHash as BlockHash,
            timestamp: block.timestamp,
            transactions,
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
    private readonly dnsLookup: DnsLookup = systemDnsLookup,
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

    const allowPrivate = this.config.get<boolean>("CHAINOPS_ALLOW_PRIVATE_RPC") ?? false;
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
      if (!(await isAllowedSepoliaRpcUrl(rpcUrl, allowPrivate, this.dnsLookup))) {
        throw new UnavailableError("rpc", { code: "M1_RPC_UNREACHABLE" });
      }
    }

    const client = createSafePublicClient(
      rpcUrl,
      {
        policy: rpcPolicyFor(env.network, allowPrivate),
        timeoutMs: RPC_TIMEOUT_MS,
        dnsLookup: this.dnsLookup,
      },
      env.network === "local_hardhat" ? hardhat : sepolia,
    );

    const built =
      purpose === "deploy"
        ? buildDeployClient(environmentId, client)
        : buildMonitorClient(environmentId, client);
    return ok(built as m1.RpcClientFor<P>);
  }
}
