import type { WatcherState, WatcherPauseReason } from "@chainops/contracts";
export interface WatcherView {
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
}
export interface WatchersPage {
  readonly items: readonly WatcherView[];
  readonly nextCursor: string | null;
  /** The caller may Add Contract (`watcher.manage`); hides the entry point when false. */
  readonly canManage: boolean;
}
export interface SubscriptionView {
  readonly signature: string;
  readonly enabled: boolean;
}
/** Read-only (LATER-M3-006: artifact ABI only in MVP, no custom upload). */
export interface AbiSourceView {
  readonly contractName: string;
  readonly sourcePath: string;
  readonly sourceRevision: string;
  readonly pipelineEvidenceRunNumber: number;
}
export interface WatcherDetail extends WatcherView {
  readonly subscriptions: readonly SubscriptionView[];
  readonly abiSource: AbiSourceView | null;
  /** The caller may pause or resume this watcher (`watcher.manage`). */
  readonly canManage: boolean;
}
/** Returned by the settings/subscription mutations: `abiSource` is read-only and unaffected. */
export interface WatcherWithSubscriptions extends WatcherView {
  readonly subscriptions: readonly SubscriptionView[];
}
