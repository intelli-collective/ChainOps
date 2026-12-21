import type { WatcherState, WatcherPauseReason } from "@chainops/contracts";
import type { ErrorMessageTable } from "#api/error-display";

export type WatcherView = {
  readonly id: string;
  readonly registryEntryId: string;
  readonly environmentId: string;
  readonly contractName: string | null;
  readonly eventCount: number;
  readonly contractAddress: string;
  readonly chainId: string;
  readonly state: WatcherState;
  readonly pauseReason: WatcherPauseReason | null;
  readonly startBlock: string;
  readonly lastIndexedBlock: string | null;
  readonly pollIntervalMs: number;
  readonly confirmations: number;
  readonly lastErrorCode: string | null;
  readonly updatedAt: string;
  readonly checkpointSavedAt: string | null;
};
export type WatchersPage = {
  readonly items: readonly WatcherView[];
  readonly nextCursor: string | null;
};
export type WatcherDetail = WatcherView & {
  readonly subscriptions: readonly { readonly signature: string; readonly enabled: boolean }[];
  /** The caller may Pause (Disconnect) or Resume this watcher (`watcher.manage`). */
  readonly canManage: boolean;
};
/** FR-M3-007: Disconnect (Pause) and Resume Monitoring. */
export const watcherMessages: ErrorMessageTable = {
  M3_WATCHER_RESUME_NOT_ALLOWED: "This contract no longer exists on the local chain.",
  M5_PROJECT_ARCHIVED: "This project is archived and read-only. Restore it to make changes.",
};
export const shortAddress = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;
export const networkName = (chainId: string) =>
  ({ "31337": "Local Hardhat", "11155111": "Sepolia" })[chainId] ?? `Chain ${chainId}`;
export const pauseLabels: Record<WatcherPauseReason, string> = {
  user: "User",
  project_archived: "Project archived",
  superseded: "Superseded",
  local_network_reset: "Local network reset",
};
export function filterWatchers(
  items: readonly WatcherView[],
  search: string,
  state: string,
  network: string,
) {
  const term = search.trim().toLowerCase();
  return items.filter(
    (item) =>
      (state === "all" || item.state === state) &&
      (network === "all" || item.chainId === network) &&
      (!term ||
        item.contractAddress.toLowerCase().includes(term) ||
        item.registryEntryId.includes(term) ||
        item.contractName?.toLowerCase().includes(term)),
  );
}
/** A list page does not describe watchers outside the current cursor page. */
export function healthSummary(items: readonly WatcherView[]) {
  if (!items.length) return "No watchers";
  if (items.some((item) => item.state === "error")) return "Needs attention";
  if (items.some((item) => item.state === "disconnected")) return "Disconnected";
  if (items.some((item) => item.state === "starting")) return "Connecting";
  if (items.every((item) => item.state === "paused")) return "Paused";
  if (items.every((item) => item.state === "active" || item.state === "lagging"))
    return "Connected";
  return "Mixed states";
}
