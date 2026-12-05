// C-025 contract suite: watcher state reads (ADR-023 rule 10, TST-11).
// Runs against the stand-in now; T-M3-013 adds the real side.
import type {
  CallContext,
  CorrelationId,
  IsoUtcString,
  m3,
  RegistryEntryId,
  WatcherId,
} from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { WatcherReadStandIn } from "../../../../test/support/stand-ins/m3/index.js";

type WatcherReadService = m3.WatcherReadService;
type WatcherStatusView = m3.WatcherStatusView;

// ASSUMPTION: Registry entry and watcher IDs are local to this suite until M2/M3 add them to the
// shared fixtures (fixtures/index.ts says each owning module adds its rows). Same UUIDv7 layout.
const entry = {
  watched: "019ae000-0000-7000-8000-000000000a01" as RegistryEntryId,
  paused: "019ae000-0000-7000-8000-000000000a02" as RegistryEntryId,
  unwatched: "019ae000-0000-7000-8000-000000000a03" as RegistryEntryId,
};

const activeWatcher: WatcherStatusView = {
  watcherId: "019ae000-0000-7000-8000-000000000b01" as WatcherId,
  state: "active",
  pauseReason: null,
  lastIndexedBlock: 128n,
  lagBlocks: 0n,
  updatedAt: "2026-12-05T10:00:00.000Z" as IsoUtcString,
};

const pausedWatcher: WatcherStatusView = {
  watcherId: "019ae000-0000-7000-8000-000000000b02" as WatcherId,
  state: "paused",
  pauseReason: "superseded",
  lastIndexedBlock: 120n,
  lagBlocks: null,
  updatedAt: "2026-12-05T10:05:00.000Z" as IsoUtcString,
};

const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.developer.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: "019ae000-0000-7000-8000-000000000c01" as CorrelationId,
};

const watcherReadContract = defineContractSuite<WatcherReadService>(
  "WatcherReadService",
  (service) => {
    it("[C-025] returns null for an entry with no watcher", async () => {
      const result = await service().getStatusForRegistryEntries(ctx, [entry.unwatched]);
      expect(result.get(entry.unwatched)).toBeNull();
    });

    it("[C-025] returns the exact watcher state and pause reason", async () => {
      const result = await service().getStatusForRegistryEntries(ctx, [entry.paused]);
      expect(result.get(entry.paused)).toEqual(pausedWatcher);
    });

    it("[C-025] answers every requested id in one batched call", async () => {
      const ids = [entry.watched, entry.paused, entry.unwatched];
      const result = await service().getStatusForRegistryEntries(ctx, ids);
      expect([...result.keys()].sort()).toEqual([...ids].sort());
      expect(result.get(entry.watched)).toEqual(activeWatcher);
    });

    it("[C-025] returns an empty map for an empty request", async () => {
      const result = await service().getStatusForRegistryEntries(ctx, []);
      expect(result.size).toBe(0);
    });
  },
);

watcherReadContract(
  "stand-in",
  () =>
    new WatcherReadStandIn([
      [entry.watched, activeWatcher],
      [entry.paused, pausedWatcher],
    ]),
);
