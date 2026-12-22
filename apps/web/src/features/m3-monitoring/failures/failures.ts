import type { WatcherFailureStatus } from "@chainops/contracts";

export type FailureRow = {
  readonly id: string;
  readonly watcherId: string;
  readonly contractName: string | null;
  readonly contractAddress: string;
  readonly chainId: string;
  readonly type: string;
  readonly status: WatcherFailureStatus;
  readonly retryCount: string;
  readonly firstFailedAt: string;
  readonly lastFailedAt: string;
  readonly nextRetryAt: string | null;
  readonly recoveredAt: string | null;
  readonly createdAt: string;
};
export type FailuresPage = {
  readonly items: readonly FailureRow[];
  readonly nextCursor: string | null;
};
export type FailureDetail = FailureRow;

export const shortAddress = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;
export const networkName = (chainId: string) =>
  ({ "31337": "Local Hardhat", "11155111": "Sepolia" })[chainId] ?? `Chain ${chainId}`;
export const utc = (value: string) =>
  `${new Date(value).toISOString().slice(0, 19).replace("T", " ")} UTC`;

// OPEN (Shared-Enums-and-States #47): the `type` column is the watcher's own error code; no
// human label catalogue exists yet, so unrecognized codes fall back to the raw code.
const typeLabels: Record<string, string> = {
  M1_RPC_ERROR: "RPC connection failed",
};
export const failureTypeLabel = (type: string) => typeLabels[type] ?? type;
const causeDescriptions: Record<string, string> = {
  M1_RPC_ERROR: "The watcher could not reach the network RPC endpoint.",
};
export const failureCauseText = (type: string) =>
  causeDescriptions[type] ?? "The watcher recorded this failure while polling the network.";

export function filterFailures(items: readonly FailureRow[], search: string, status: string) {
  const term = search.trim().toLowerCase();
  return items.filter(
    (item) =>
      (status === "all" || item.status === status) &&
      (!term ||
        item.contractAddress.toLowerCase().includes(term) ||
        item.contractName?.toLowerCase().includes(term) ||
        failureTypeLabel(item.type).toLowerCase().includes(term)),
  );
}
