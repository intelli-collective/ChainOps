// @provider m1
// @consumers m2 (deploy), m3 (monitor)
// C-019 RPC client factory (contracts.d.ts §10; ADR-016 rule 5.2). No RPC URL ever leaves M1.
import type {
  Address,
  BlockHash,
  CallContext,
  EnvironmentId,
  Hex,
  Result,
  TxHash,
} from "../common/index.js";

/** Receipt subset used by M2/M3. */
export interface RpcReceipt {
  readonly txHash: TxHash;
  readonly status: "success" | "reverted";
  readonly blockNumber: bigint;
  readonly blockHash: BlockHash;
  readonly contractAddress: Address | null;
  readonly gasUsed: bigint;
  readonly effectiveGasPriceWei: bigint;
  readonly from: Address;
  readonly to: Address | null;
}
export interface RpcTransaction {
  readonly hash: TxHash;
  readonly from: Address;
  readonly to: Address | null;
  readonly nonce: bigint;
  readonly input: Hex;
  readonly valueWei: bigint;
  readonly blockNumber: bigint | null;
}
export interface RpcBlock {
  readonly number: bigint;
  readonly hash: BlockHash;
  readonly parentHash: BlockHash;
  readonly timestamp: bigint;
  readonly transactions: ReadonlyArray<RpcTransaction>;
}
export interface RpcLog {
  readonly address: Address;
  readonly topics: ReadonlyArray<Hex>;
  readonly data: Hex;
  readonly blockNumber: bigint;
  readonly blockHash: BlockHash;
  readonly transactionHash: TxHash;
  readonly logIndex: bigint;
}
export interface FeeData {
  readonly baseFeeWei: bigint;
  readonly maxPriorityFeePerGasWei: bigint;
}

/** Methods allowed for purpose "deploy" (ADR-016 rule 5.2). Errors thrown as UnavailableError with M1_RPC_* codes. */
export interface DeployRpcClient {
  readonly purpose: "deploy";
  readonly environmentId: EnvironmentId;
  getChainId(): Promise<number>;
  getBlockNumber(): Promise<bigint>;
  getBalance(address: Address): Promise<bigint>;
  getPendingTransactionCount(address: Address): Promise<bigint>;
  estimateGas(request: {
    readonly from: Address;
    readonly data: Hex;
    readonly valueWei: bigint;
  }): Promise<bigint>;
  getFeeData(): Promise<FeeData>;
  sendRawTransaction(raw: Hex): Promise<TxHash>;
  getTransactionReceipt(hash: TxHash): Promise<RpcReceipt | null>;
  getTransactionByHash(hash: TxHash): Promise<RpcTransaction | null>;
  getCode(address: Address, blockNumber?: bigint): Promise<Hex>;
  getBlockHash(blockNumber: bigint): Promise<BlockHash | null>;
}
/** Methods allowed for purpose "monitor". Traces are OPEN (DEC-M3-006). */
export interface MonitorRpcClient {
  readonly purpose: "monitor";
  readonly environmentId: EnvironmentId;
  getChainId(): Promise<number>;
  getBlockNumber(): Promise<bigint>;
  getBlock(blockNumber: bigint, includeTransactions: boolean): Promise<RpcBlock | null>;
  getLogs(filter: {
    readonly address: Address;
    readonly fromBlock: bigint;
    readonly toBlock: bigint;
    readonly topics?: ReadonlyArray<Hex | null>;
  }): Promise<ReadonlyArray<RpcLog>>;
  getTransactionByHash(hash: TxHash): Promise<RpcTransaction | null>;
  getTransactionReceipt(hash: TxHash): Promise<RpcReceipt | null>;
}
export type RpcPurpose = "deploy" | "monitor";
export type RpcClientFor<P extends RpcPurpose> = P extends "deploy"
  ? DeployRpcClient
  : MonitorRpcClient;

/**
 * C-019 — RPC client factory, called as `m1.rpc.clientFor(ctx, environmentId, purpose)` everywhere (ADR-014/016/017). The URL stays inside M1's closure (ADR-016 rule 5.2), SSRF rules apply
 * (ADR-021 rule 6). Clients may be cached per worker process.
 * @provider m1  @consumers m2 ("deploy"), m3 ("monitor"); m1 itself for Test connection
 * @mode sync, in-process. Worker for deploy/monitor; api only for M1 "Test connection".
 */
export interface RpcClientFactory {
  clientFor<P extends RpcPurpose>(
    ctx: CallContext,
    environmentId: EnvironmentId,
    purpose: P,
  ): Promise<Result<RpcClientFor<P>>>;
}
