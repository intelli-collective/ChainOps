// @provider m1
// @consumers m2 (preflight, submit, confirm), m3 (handoff, watcher), m5 (dashboard, wizard)
// C-018 environment and wallet reads (contracts.d.ts §10; ADR-016 rule 5.1).
import type {
  Address,
  CallContext,
  ChainId,
  EnvironmentConnectionStatus,
  EnvironmentId,
  IsoUtcString,
  Network,
  ProjectId,
  Result,
  WalletId,
} from "../common/index.js";

/** Safe environment view. Never the RPC URL, keys or build secrets (ADR-016 rule 5.1). */
export interface EnvironmentDescriptor {
  readonly id: EnvironmentId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly network: Network;
  readonly chainId: ChainId;
  /** Local 1, Sepolia 2 (BR-008). */
  readonly confirmations: number;
  readonly explorerUrl: string | null;
  /** "Start watcher after deployment" setting (default on, BR-018). */
  readonly watcherAutoStart: boolean;
  readonly walletAddress: Address | null;
  /** ID of the active deployer wallet; null while the wallet is not ready. */
  readonly walletId: WalletId | null;
  readonly walletGeneration: number;
  readonly connectionStatus: EnvironmentConnectionStatus;
  readonly deploymentRulesSummary: string;
}

export interface WalletBalance {
  readonly environmentId: EnvironmentId;
  readonly address: Address;
  readonly balanceWei: bigint;
  readonly readAt: IsoUtcString;
  /** True while below 0.02 ETH since the last notification (ADR-028 rule 7). */
  readonly lowBalanceFlagged: boolean;
}

/**
 * C-018 — Environment and wallet reads.
 * @provider m1  @consumers m2 (preflight, submit, confirm), m3 (handoff, watcher), m5 (dashboard, wizard)
 * @mode sync, in-process. `getBalance` calls the RPC (outside any DB transaction, BE-12) and, for
 *   Sepolia, may set/clear the low-balance flag and publish `wallet.balance_low` in its own transaction.
 */
export interface EnvironmentReadService {
  getDescriptor(
    ctx: CallContext,
    environmentId: EnvironmentId,
  ): Promise<Result<EnvironmentDescriptor>>;
  listForProject(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<EnvironmentDescriptor>>;
  getBalance(ctx: CallContext, environmentId: EnvironmentId): Promise<Result<WalletBalance>>;
}
