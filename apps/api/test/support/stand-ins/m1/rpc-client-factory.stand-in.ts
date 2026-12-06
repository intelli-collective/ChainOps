// Stand-in for M1's C-019 RPC client factory (TST-10, TST-11, TST-12; ADR-016 rule 5.2).
// Two modes:
//   - in memory (default): one `InMemoryChain` per environment that tests seed and inspect;
//   - hardhat-node: `RpcClientFactoryStandIn.fromTestEnv()` points the Local Hardhat environment at
//     CHAINOPS_LOCAL_RPC_URL (the Compose `hardhat-node`, chain 31337). Sepolia stays in memory:
//     automated tests never call Sepolia (TST-12).
// The URL never leaves this file, as it never leaves M1 (ADR-016 rule 5.2).
import type {
  Address,
  BlockHash,
  CallContext,
  EnvironmentId,
  Hex,
  m1,
  Result,
  TxHash,
} from "@chainops/contracts";
import {
  createPublicClient,
  http,
  keccak256,
  type PublicClient,
  type Log as ViemLog,
  type Transaction as ViemTransaction,
  type TransactionReceipt as ViemReceipt,
} from "viem";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { m1Ids } from "./ids.js";

type DeployRpcClient = m1.DeployRpcClient;
type FeeData = m1.FeeData;
type MonitorRpcClient = m1.MonitorRpcClient;
type RpcBlock = m1.RpcBlock;
type RpcClientFactory = m1.RpcClientFactory;
type RpcClientFor<P extends m1.RpcPurpose> = m1.RpcClientFor<P>;
type RpcLog = m1.RpcLog;
type RpcPurpose = m1.RpcPurpose;
type RpcReceipt = m1.RpcReceipt;
type RpcTransaction = m1.RpcTransaction;

const lower = (address: Address) => address.toLowerCase() as Address;

/** A tiny in-memory chain. Tests seed its maps and read `sentRawTransactions`. */
export class InMemoryChain {
  blockNumber = 1n;
  feeData: FeeData = { baseFeeWei: 1_000_000_000n, maxPriorityFeePerGasWei: 1_000_000_000n };
  gasEstimate = 500_000n;
  readonly balances = new Map<Address, bigint>();
  readonly pendingNonces = new Map<Address, bigint>();
  readonly code = new Map<Address, Hex>();
  readonly receipts = new Map<TxHash, RpcReceipt>();
  readonly transactions = new Map<TxHash, RpcTransaction>();
  readonly blocks = new Map<bigint, RpcBlock>();
  readonly logs: RpcLog[] = [];
  readonly sentRawTransactions: Hex[] = [];

  constructor(readonly chainId: number) {}

  deployClient(environmentId: EnvironmentId): DeployRpcClient {
    return {
      purpose: "deploy",
      environmentId,
      getChainId: () => Promise.resolve(this.chainId),
      getBlockNumber: () => Promise.resolve(this.blockNumber),
      getBalance: (address) => Promise.resolve(this.balances.get(lower(address)) ?? 0n),
      getPendingTransactionCount: (address) =>
        Promise.resolve(this.pendingNonces.get(lower(address)) ?? 0n),
      estimateGas: () => Promise.resolve(this.gasEstimate),
      getFeeData: () => Promise.resolve(this.feeData),
      sendRawTransaction: (raw) => {
        this.sentRawTransactions.push(raw);
        return Promise.resolve(keccak256(raw) as TxHash);
      },
      getTransactionReceipt: (hash) => Promise.resolve(this.receipts.get(hash) ?? null),
      getTransactionByHash: (hash) => Promise.resolve(this.transactions.get(hash) ?? null),
      getCode: (address) => Promise.resolve(this.code.get(lower(address)) ?? "0x"),
      getBlockHash: (blockNumber) => Promise.resolve(this.blocks.get(blockNumber)?.hash ?? null),
    };
  }

  monitorClient(environmentId: EnvironmentId): MonitorRpcClient {
    return {
      purpose: "monitor",
      environmentId,
      getChainId: () => Promise.resolve(this.chainId),
      getBlockNumber: () => Promise.resolve(this.blockNumber),
      getBlock: (blockNumber, includeTransactions) => {
        const block = this.blocks.get(blockNumber);
        if (!block) return Promise.resolve(null);
        return Promise.resolve(includeTransactions ? block : { ...block, transactions: [] });
      },
      getLogs: (filter) =>
        Promise.resolve(
          this.logs.filter(
            (log) =>
              lower(log.address) === lower(filter.address) &&
              log.blockNumber >= filter.fromBlock &&
              log.blockNumber <= filter.toBlock &&
              (filter.topics ?? []).every((topic, i) => topic === null || log.topics[i] === topic),
          ),
        ),
      getTransactionByHash: (hash) => Promise.resolve(this.transactions.get(hash) ?? null),
      getTransactionReceipt: (hash) => Promise.resolve(this.receipts.get(hash) ?? null),
    };
  }
}

export interface RpcClientFactoryOptions {
  /** One chain per environment; default Local Hardhat (31337) and Sepolia (11155111). */
  readonly chains?: ReadonlyMap<EnvironmentId, InMemoryChain>;
  /** hardhat-node URL for the Local Hardhat environment (test env only). */
  readonly hardhatUrl?: string;
}

export class RpcClientFactoryStandIn implements RpcClientFactory {
  readonly chains: ReadonlyMap<EnvironmentId, InMemoryChain>;
  private readonly hardhat?: PublicClient;
  readonly calls: Array<{ environmentId: EnvironmentId; purpose: RpcPurpose }> = [];

  constructor(options: RpcClientFactoryOptions = {}) {
    this.chains =
      options.chains ??
      new Map([
        [m1Ids.localEnvironment, new InMemoryChain(31337)],
        [m1Ids.sepoliaEnvironment, new InMemoryChain(11155111)],
      ]);
    if (options.hardhatUrl) {
      this.hardhat = createPublicClient({
        transport: http(options.hardhatUrl, { timeout: 10_000 }),
      });
    }
  }

  /** Local Hardhat backed by `hardhat-node` when CHAINOPS_LOCAL_RPC_URL is set, else in memory. */
  static fromTestEnv(): RpcClientFactoryStandIn {
    const hardhatUrl = process.env.CHAINOPS_LOCAL_RPC_URL;
    return new RpcClientFactoryStandIn(hardhatUrl ? { hardhatUrl } : {});
  }

  clientFor<P extends RpcPurpose>(
    _ctx: CallContext,
    environmentId: EnvironmentId,
    purpose: P,
  ): Promise<Result<RpcClientFor<P>>> {
    this.calls.push({ environmentId, purpose });
    if (this.hardhat && environmentId === m1Ids.localEnvironment) {
      const client =
        purpose === "deploy"
          ? hardhatDeployClient(this.hardhat, environmentId)
          : hardhatMonitorClient(this.hardhat, environmentId);
      return Promise.resolve(ok(client as RpcClientFor<P>));
    }
    const chain = this.chains.get(environmentId);
    if (!chain) {
      return Promise.resolve(fail("notFound", "PLATFORM_NOT_FOUND", "Environment not found."));
    }
    const client =
      purpose === "deploy" ? chain.deployClient(environmentId) : chain.monitorClient(environmentId);
    return Promise.resolve(ok(client as RpcClientFor<P>));
  }
}

// ---- hardhat-node clients (viem, ADR-014) ----

function hardhatDeployClient(client: PublicClient, environmentId: EnvironmentId): DeployRpcClient {
  return {
    purpose: "deploy",
    environmentId,
    getChainId: () => client.getChainId(),
    getBlockNumber: () => client.getBlockNumber({ cacheTime: 0 }),
    getBalance: (address) => client.getBalance({ address }),
    getPendingTransactionCount: async (address) =>
      BigInt(await client.getTransactionCount({ address, blockTag: "pending" })),
    estimateGas: (request) =>
      client.estimateGas({ account: request.from, data: request.data, value: request.valueWei }),
    getFeeData: async () => {
      const block = await client.getBlock({ blockTag: "latest" });
      return {
        baseFeeWei: block.baseFeePerGas ?? 0n,
        maxPriorityFeePerGasWei: await client.estimateMaxPriorityFeePerGas(),
      };
    },
    sendRawTransaction: async (raw) =>
      (await client.sendRawTransaction({ serializedTransaction: raw })) as TxHash,
    getTransactionReceipt: (hash) => receiptOrNull(client, hash),
    getTransactionByHash: (hash) => transactionOrNull(client, hash),
    getCode: async (address, blockNumber) =>
      (await client.getCode(blockNumber === undefined ? { address } : { address, blockNumber })) ??
      "0x",
    getBlockHash: async (blockNumber) => {
      const block = await client.getBlock({ blockNumber }).catch(() => null);
      return (block?.hash ?? null) as BlockHash | null;
    },
  };
}

function hardhatMonitorClient(
  client: PublicClient,
  environmentId: EnvironmentId,
): MonitorRpcClient {
  return {
    purpose: "monitor",
    environmentId,
    getChainId: () => client.getChainId(),
    getBlockNumber: () => client.getBlockNumber({ cacheTime: 0 }),
    getBlock: async (blockNumber, includeTransactions) => {
      const block = await client
        .getBlock({ blockNumber, includeTransactions: true })
        .catch(() => null);
      if (!block?.hash || block.number === null) return null;
      return {
        number: block.number,
        hash: block.hash as BlockHash,
        parentHash: block.parentHash as BlockHash,
        timestamp: block.timestamp,
        transactions: includeTransactions ? block.transactions.map(toTransaction) : [],
      };
    },
    getLogs: async (filter) => {
      const logs = await client.request({
        method: "eth_getLogs",
        params: [
          {
            address: filter.address,
            fromBlock: `0x${filter.fromBlock.toString(16)}`,
            toBlock: `0x${filter.toBlock.toString(16)}`,
            ...(filter.topics ? { topics: [...filter.topics] } : {}),
          },
        ],
      });
      return logs.map((log) => toLog(log as unknown as RawLog));
    },
    getTransactionByHash: (hash) => transactionOrNull(client, hash),
    getTransactionReceipt: (hash) => receiptOrNull(client, hash),
  };
}

async function receiptOrNull(client: PublicClient, hash: TxHash): Promise<RpcReceipt | null> {
  const receipt: ViemReceipt | null = await client
    .getTransactionReceipt({ hash })
    .catch(() => null);
  if (!receipt) return null;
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

async function transactionOrNull(
  client: PublicClient,
  hash: TxHash,
): Promise<RpcTransaction | null> {
  const transaction = await client.getTransaction({ hash }).catch(() => null);
  return transaction ? toTransaction(transaction) : null;
}

function toTransaction(transaction: ViemTransaction): RpcTransaction {
  return {
    hash: transaction.hash as TxHash,
    from: transaction.from as Address,
    to: (transaction.to ?? null) as Address | null,
    nonce: BigInt(transaction.nonce),
    input: transaction.input,
    valueWei: transaction.value,
    blockNumber: transaction.blockNumber,
  };
}

/** `eth_getLogs` result before viem formatting: quantities are hex strings. */
type RawLog = Omit<ViemLog, "blockNumber" | "logIndex"> & { blockNumber: Hex; logIndex: Hex };

function toLog(log: RawLog): RpcLog {
  return {
    address: log.address as Address,
    topics: log.topics as ReadonlyArray<Hex>,
    data: log.data,
    blockNumber: BigInt(log.blockNumber),
    blockHash: log.blockHash as BlockHash,
    transactionHash: log.transactionHash as TxHash,
    logIndex: BigInt(log.logIndex),
  };
}
