import { describe, expect, it, vi } from "vitest";
import type { CallContext, ProjectId } from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import type {
  MonitoredContractRow,
  OverviewRepository,
  ThroughputRow,
  WatcherStateCounts,
} from "../infra/overview.repository.js";
import { OverviewQueryService } from "./overview-query.service.js";

const PROJECT = "019ae000-0000-7000-8000-000000000001" as ProjectId;
const ctx = { projectId: PROJECT, organizationId: "org" } as unknown as CallContext;

function fakeDatabase() {
  return { withTransaction: (op: (tx: Tx) => Promise<unknown>) => op({} as Tx) } as never;
}
function fakePermissions(allowed = true) {
  return { can: vi.fn().mockResolvedValue({ allowed }) } as never;
}
function fakeRepository(overrides: {
  networks?: string[];
  stateCounts?: WatcherStateCounts[];
  eventsIndexed24h?: number;
  throughput?: ThroughputRow[];
  monitoredContracts?: { items: MonitoredContractRow[]; total: number };
}) {
  const stateCountsInTx = vi.fn().mockResolvedValue(overrides.stateCounts ?? []);
  const mocks = {
    networksInTx: vi.fn().mockResolvedValue(overrides.networks ?? []),
    stateCountsInTx,
    eventsIndexed24hInTx: vi.fn().mockResolvedValue(overrides.eventsIndexed24h ?? 0),
    throughputInTx: vi.fn().mockResolvedValue(overrides.throughput ?? []),
    monitoredContractsInTx: vi
      .fn()
      .mockResolvedValue(overrides.monitoredContracts ?? { items: [], total: 0 }),
  };
  return { repository: mocks as unknown as OverviewRepository, stateCountsInTx };
}

describe("OverviewQueryService (unit)", () => {
  it("[#276] a project with no watchers returns the zero state without querying a chain", async () => {
    const service = new OverviewQueryService(
      fakeDatabase(),
      fakeRepository({ networks: [] }).repository,
      fakePermissions(),
    );
    const result = await service.summary(ctx, PROJECT, undefined);
    expect(result).toMatchObject({
      networks: [],
      chainId: null,
      watchers: { healthy: 0, total: 0, lagging: 0, disconnected: 0, errors: 0 },
      eventsIndexed24h: 0,
      lastIndexedBlock: null,
      synced: true,
      monitoredContracts: [],
      monitoredContractsTotal: 0,
    });
    expect(result.throughput).toHaveLength(24);
  });

  it("[#276] defaults to the first available network when none is requested or the requested one is unknown", async () => {
    const { repository, stateCountsInTx } = fakeRepository({
      networks: ["31337", "11155111"],
    });
    const service = new OverviewQueryService(fakeDatabase(), repository, fakePermissions());
    await service.summary(ctx, PROJECT, undefined);
    expect(stateCountsInTx).toHaveBeenCalledWith(expect.anything(), PROJECT, 31337n);
    await service.summary(ctx, PROJECT, "999999");
    expect(stateCountsInTx).toHaveBeenLastCalledWith(expect.anything(), PROJECT, 31337n);
    await service.summary(ctx, PROJECT, "11155111");
    expect(stateCountsInTx).toHaveBeenLastCalledWith(expect.anything(), PROJECT, 11155111n);
  });

  it("[#276] healthy is exactly the active count (ADR-023 r2.1), and lagging watchers mean not synced", async () => {
    const service = new OverviewQueryService(
      fakeDatabase(),
      fakeRepository({
        networks: ["31337"],
        stateCounts: [
          { state: "active", count: 2, minLastIndexedBlock: "100" },
          { state: "lagging", count: 1, minLastIndexedBlock: "90" },
          { state: "disconnected", count: 1, minLastIndexedBlock: null },
        ],
      }).repository,
      fakePermissions(),
    );
    const result = await service.summary(ctx, PROJECT, "31337");
    expect(result.watchers).toEqual({
      healthy: 2,
      total: 4,
      lagging: 1,
      disconnected: 1,
      errors: 0,
    });
    expect(result.synced).toBe(false);
    expect(result.lastIndexedBlock).toBe("100");
  });

  it("[#276] with no active watcher, the last indexed block falls back to the overall minimum", async () => {
    const service = new OverviewQueryService(
      fakeDatabase(),
      fakeRepository({
        networks: ["31337"],
        stateCounts: [
          { state: "lagging", count: 1, minLastIndexedBlock: "90" },
          { state: "disconnected", count: 1, minLastIndexedBlock: "50" },
        ],
      }).repository,
      fakePermissions(),
    );
    const result = await service.summary(ctx, PROJECT, "31337");
    expect(result.lastIndexedBlock).toBe("50");
    expect(result.watchers.healthy).toBe(0);
  });

  it("[#276] throughput is 24 hourly buckets, oldest first, with each series keyed by event name", async () => {
    vi.useFakeTimers();
    try {
      const now = new Date("2026-12-23T15:47:00Z");
      vi.setSystemTime(now);
      const hourStart = new Date("2026-12-23T15:00:00Z");
      const service = new OverviewQueryService(
        fakeDatabase(),
        fakeRepository({
          networks: ["31337"],
          throughput: [
            { hour: new Date(hourStart.getTime() - 3_600_000), eventName: "Deposited", count: 3 },
            { hour: hourStart, eventName: null, count: 1 },
          ],
        }).repository,
        fakePermissions(),
      );
      const result = await service.summary(ctx, PROJECT, "31337");
      expect(result.throughput).toHaveLength(24);
      expect(result.throughput[0]!.hour).toBe(
        new Date(hourStart.getTime() - 23 * 3_600_000).toISOString(),
      );
      expect(result.throughput.at(-1)!.hour).toBe(hourStart.toISOString());
      expect(result.throughput.at(-2)!.series).toEqual({ Deposited: 3 });
      expect(result.throughput.at(-1)!.series).toEqual({ Undecoded: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("[#276] a project the caller cannot view is reported as not found", async () => {
    const service = new OverviewQueryService(
      fakeDatabase(),
      fakeRepository({}).repository,
      fakePermissions(false),
    );
    await expect(service.summary(ctx, PROJECT, undefined)).rejects.toMatchObject({
      code: "PLATFORM_NOT_FOUND",
      failure: { category: "notFound" },
    });
  });
});
