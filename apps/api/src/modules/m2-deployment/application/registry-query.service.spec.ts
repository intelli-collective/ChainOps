import type {
  Address,
  ArtifactId,
  BlockHash,
  CallContext,
  CorrelationId,
  DeploymentAttemptId,
  EnvironmentId,
  m1,
  m3,
  m5,
  RegistryEntryId,
  RunId,
  TxHash,
} from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import type { RegistryEntryRow, RegistryRepository } from "../infra/registry.repository.js";
import { RegistryQueryService } from "./registry-query.service.js";

const projectId = fx.project.chainVault.id;
const entryId = "019ae000-0000-7000-8000-000000000a01" as RegistryEntryId;
const runId = "019ae000-0000-7000-8000-000000000701" as RunId;
const artifactId = "019ae000-0000-7000-8000-000000000801" as ArtifactId;

const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.developer.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId,
  correlationId: "019ae000-0000-7000-8000-000000000c11" as CorrelationId,
};

const sampleRow: RegistryEntryRow = {
  id: entryId,
  projectId,
  deploymentId: "019ae000-0000-7000-8000-000000000e01" as DeploymentAttemptId,
  runId,
  artifactId,
  environmentId: "019ae000-0000-7000-8000-000000000f01" as EnvironmentId,
  network: "sepolia",
  chainId: 11155111n,
  contractName: "Escrow",
  version: 1,
  address: "0x1111111111111111111111111111111111111111" as Address,
  txHash: `0x${"1".repeat(64)}` as TxHash,
  deployBlockNumber: 7842311n,
  deployBlockHash: `0x${"b".repeat(64)}` as BlockHash,
  status: "active",
  supersededByEntryId: null,
  supersededAt: null,
  resetDetectedAt: null,
  registeredAt: new Date("2026-10-26T14:32:00.000Z"),
  updatedAt: new Date("2026-10-26T14:32:00.000Z"),
};

function makeService(overrides?: {
  allowed?: boolean;
  entry?: RegistryEntryRow | undefined;
  artifactResult?: Promise<m1.ArtifactDetail> | "fail" | "reject";
  runsReject?: boolean;
  watchers?: m3.WatcherReadService;
}) {
  const allowed = overrides?.allowed ?? true;
  const db = {
    withTransaction: (fn: (tx: object) => unknown) => fn({}),
  } as unknown as DatabaseService;
  const repo = {
    listEntriesByProjectInTx: vi
      .fn()
      .mockResolvedValue(
        overrides?.entry
          ? [{ ...overrides.entry, registeredAtText: "2026-10-26T14:32:00.000000Z" }]
          : [],
      ),
    findEntryByIdInProjectInTx: vi
      .fn()
      .mockResolvedValue(
        overrides && "entry" in overrides
          ? overrides.entry
            ? { entry: overrides.entry, confirmedAt: new Date("2026-10-26T14:31:00.000Z") }
            : undefined
          : { entry: sampleRow, confirmedAt: new Date("2026-10-26T14:31:00.000Z") },
      ),
  } as unknown as RegistryRepository;
  const permissions = {
    can: vi.fn().mockResolvedValue({ allowed }),
  } as unknown as m5.PermissionService;
  const runs = {
    getRunSummaries: overrides?.runsReject
      ? vi.fn().mockRejectedValue(new Error("runs down"))
      : vi.fn().mockResolvedValue(
          new Map([
            [
              runId,
              {
                runId,
                projectId,
                runNumber: 128,
                commitSha: "a3f9c2e111111111111111111111111111111111",
              },
            ],
          ]),
        ),
  } as unknown as m1.RunReadService;
  const artifacts = {
    get: vi.fn().mockImplementation(() => {
      if (overrides?.artifactResult === "fail") {
        return Promise.resolve({
          ok: false,
          error: { category: "notFound", code: "PLATFORM_NOT_FOUND", message: "missing" },
        });
      }
      if (overrides?.artifactResult === "reject") {
        return Promise.reject(new Error("artifact service down"));
      }
      return Promise.resolve({
        ok: true,
        value: {
          ref: { artifactId, runId, contractName: "Escrow", sourcePath: "contracts/Escrow.sol" },
          abi: [{ type: "constructor", inputs: [{ name: "arbiter", type: "address" }] }],
          compilerVersion: "0.8.28",
          sizeBytes: 1200,
        },
      });
    }),
  } as unknown as m1.ArtifactReadService;

  const watchers: m3.WatcherReadService = overrides?.watchers ?? {
    getStatusForRegistryEntries: vi.fn().mockResolvedValue(new Map()),
  };
  return new RegistryQueryService(db, repo, permissions, runs, artifacts, watchers);
}

describe("RegistryQueryService", () => {
  it("[AC-#244] returns PLATFORM_NOT_FOUND when project.view is denied", async () => {
    const svc = makeService({ allowed: false });
    const listRes = await svc.listForProject(ctx, projectId);
    const getRes = await svc.getById(ctx, projectId, entryId);
    expect(listRes).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
    expect(getRes).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
  });

  it("[AC-#244] returns entry with ABI and compilerVersion when C-017 succeeds", async () => {
    const svc = makeService();
    const res = await svc.getById(ctx, projectId, entryId);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.chainId).toBe("11155111");
      expect(res.value.deployBlockNumber).toBe("7842311");
      expect(res.value.confirmedAt).toBe("2026-10-26T14:31:00.000Z");
      expect(res.value.compilerVersion).toBe("0.8.28");
      expect(res.value.abi).toEqual([
        { type: "constructor", inputs: [{ name: "arbiter", type: "address" }] },
      ]);
      expect(res.value.linkedRelease).toEqual({
        runNumber: 128,
        commitSha: "a3f9c2e111111111111111111111111111111111",
      });
    }
  });

  it("[AC-#244] still returns the entry with abi: null when C-017 get() fails or rejects", async () => {
    for (const artifactResult of ["fail", "reject"] as const) {
      const svc = makeService({ artifactResult, runsReject: true });
      const res = await svc.getById(ctx, projectId, entryId);
      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.id).toBe(entryId);
        expect(res.value.abi).toBeNull();
        expect(res.value.compilerVersion).toBeNull();
        expect(res.value.linkedRelease).toBeNull();
      }
    }
  });

  it("[AC-#282-03] list and detail show M3's state name from one batched C-025 read", async () => {
    const getStatusForRegistryEntries = vi
      .fn()
      .mockResolvedValue(new Map([[entryId, { state: "lagging", pauseReason: null }]]));
    const svc = makeService({
      entry: sampleRow,
      watchers: { getStatusForRegistryEntries } as unknown as m3.WatcherReadService,
    });
    const list = await svc.listForProject(ctx, projectId);
    const detail = await svc.getById(ctx, projectId, entryId);
    const shown = { kind: "state", state: "lagging", pauseReason: null };
    expect(list).toMatchObject({ ok: true, value: { items: [{ watcher: shown }] } });
    expect(detail).toMatchObject({ ok: true, value: { watcher: shown } });
    expect(getStatusForRegistryEntries).toHaveBeenCalledTimes(2);
    expect(getStatusForRegistryEntries.mock.calls[0]?.[1]).toEqual([entryId]);
  });

  it("[AC-#282-04] an entry without a watcher shows Not monitored", async () => {
    const svc = makeService({ entry: sampleRow });
    const detail = await svc.getById(ctx, projectId, entryId);
    expect(detail).toMatchObject({ ok: true, value: { watcher: { kind: "not_monitored" } } });
  });

  it("[AC-#282-05] when M3 cannot be read the entry still loads with watcher: null", async () => {
    const svc = makeService({
      entry: sampleRow,
      watchers: {
        getStatusForRegistryEntries: vi.fn().mockRejectedValue(new Error("m3 down")),
      } as unknown as m3.WatcherReadService,
    });
    const list = await svc.listForProject(ctx, projectId);
    const detail = await svc.getById(ctx, projectId, entryId);
    expect(list).toMatchObject({ ok: true, value: { items: [{ watcher: null }] } });
    expect(detail).toMatchObject({ ok: true, value: { watcher: null } });
  });
});
