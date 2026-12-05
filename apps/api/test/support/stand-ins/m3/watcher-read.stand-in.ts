// Stand-in for M3's C-025 watcher state reads (TST-10, TST-11; ADR-023 rule 10).
// In memory only: tests seed the watchers they need through the constructor.
import type { CallContext, m3, RegistryEntryId } from "@chainops/contracts";

type WatcherReadService = m3.WatcherReadService;
type WatcherStatusView = m3.WatcherStatusView;

/** One seeded watcher: the Registry entry it watches and the status the stand-in reports. */
export type WatcherReadSeed = readonly [RegistryEntryId, WatcherStatusView];

export class WatcherReadStandIn implements WatcherReadService {
  private readonly watchers: ReadonlyMap<RegistryEntryId, WatcherStatusView>;

  constructor(seed: ReadonlyArray<WatcherReadSeed> = []) {
    this.watchers = new Map(seed);
  }

  /** One batched read; `null` means the entry has no watcher ("Not monitored"). */
  getStatusForRegistryEntries(
    _ctx: CallContext,
    registryEntryIds: ReadonlyArray<RegistryEntryId>,
  ): Promise<ReadonlyMap<RegistryEntryId, WatcherStatusView | null>> {
    const result = new Map<RegistryEntryId, WatcherStatusView | null>();
    for (const id of registryEntryIds) result.set(id, this.watchers.get(id) ?? null);
    return Promise.resolve(result);
  }
}
