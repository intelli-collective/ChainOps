// @provider m3
// @consumers m2 (contract page, Registry), m5 (dashboard, release report)
// C-025 watcher state reads (contracts.d.ts §14; ADR-023 rule 10). toWatcherDisplay (C-036) is not here: it is code, and this ticket adds types only.
import type {
  CallContext,
  IsoUtcString,
  RegistryEntryId,
  WatcherId,
  WatcherPauseReason,
  WatcherState,
} from "../common/index.js";

export interface WatcherStatusView {
  readonly watcherId: WatcherId;
  readonly state: WatcherState;
  readonly pauseReason: WatcherPauseReason | null;
  readonly lastIndexedBlock: bigint | null;
  readonly lagBlocks: bigint | null;
  readonly updatedAt: IsoUtcString;
}

/**
 * DEC-M2-013 mapping (ADR-023 rule 10.2): M2 screens, dashboard and report show M3's exact state name,
 * or the label "Not monitored" when there is no watcher. No "Healthy/Degraded" collapse.
 */
export type WatcherDisplay =
  | {
      readonly kind: "state";
      readonly state: WatcherState;
      readonly pauseReason: WatcherPauseReason | null;
    }
  | { readonly kind: "not_monitored" };

/**
 * C-025 — Watcher state reads.
 * @provider m3  @consumers m2 (contract page, Registry), m5 (dashboard, release report)
 * @mode sync, in-process, batched read. Map value `null` = no watcher.
 */
export interface WatcherReadService {
  getStatusForRegistryEntries(
    ctx: CallContext,
    registryEntryIds: ReadonlyArray<RegistryEntryId>,
  ): Promise<ReadonlyMap<RegistryEntryId, WatcherStatusView | null>>;
}
