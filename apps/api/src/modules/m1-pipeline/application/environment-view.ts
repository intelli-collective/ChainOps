// What the API may say about an environment. The RPC URL is never part of it (ADR-016).
import type { EnvironmentId, Network, ProjectId } from "@chainops/contracts";
import type { DeployerWalletRow, EnvironmentRow } from "../infra/environments.repository.js";

export interface SafeEnvironmentView {
  readonly id: EnvironmentId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly network: Network;
  readonly chainId: string;
  readonly confirmations: number;
  readonly explorerUrl: string | null;
  readonly watcherAutoStart: boolean;
  readonly connectionStatus: EnvironmentRow["connectionStatus"];
  readonly connectionCheckedAt: string | null;
  readonly deploymentRulesSummary: string;
  /** Active deployer address, or null while the worker is still generating the Sepolia key. */
  readonly walletAddress: string | null;
  /** True when an encrypted RPC URL is stored. The URL itself is never returned (ADR-016, T-M1-029). */
  readonly rpcUrlStored: boolean;
  readonly createdAt: string;
}

export function toSafeView(row: EnvironmentRow, wallet?: DeployerWalletRow): SafeEnvironmentView {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    network: row.network,
    chainId: String(row.chainId),
    confirmations: row.confirmations,
    explorerUrl: row.explorerUrl,
    watcherAutoStart: row.isWatcherAutoStart,
    connectionStatus: row.connectionStatus,
    connectionCheckedAt: row.connectionCheckedAt?.toISOString() ?? null,
    deploymentRulesSummary: row.deployRuleSummary,
    walletAddress: wallet?.address ?? null,
    rpcUrlStored: row.rpcUrlCiphertext !== null,
    createdAt: row.createdAt.toISOString(),
  };
}
