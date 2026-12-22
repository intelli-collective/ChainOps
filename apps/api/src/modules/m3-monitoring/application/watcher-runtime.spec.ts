import type { JobEnvelope } from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import type {
  Address,
  ArtifactId,
  EnvironmentId,
  RegistryEntryId,
  WatcherFailureId,
  WatcherId,
  m1,
  m5,
} from "@chainops/contracts";
import { afterEach, expect, it, vi } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import {
  WatchersRepository,
  type RecoverableWatcher,
  type WatcherRow,
} from "../infra/watchers.repository.js";
import {
  WatcherFailuresRepository,
  type WatcherFailureRow,
} from "../infra/watcher-failures.repository.js";
import { WatcherRuntimeService } from "./watcher-runtime.service.js";
import type { EventIndexerService } from "./event-indexer.service.js";

const runtimes: WatcherRuntimeService[] = [];
afterEach(async () => {
  await Promise.all(runtimes.splice(0).map((runtime) => runtime.onApplicationShutdown()));
  vi.useRealTimers();
});
function makeFailuresRepository() {
  const repository = new WatcherFailuresRepository();
  const rows: WatcherFailureRow[] = [];
  let seq = 0;
  vi.spyOn(repository, "openInTx").mockImplementation((_tx, watcherId, type) =>
    Promise.resolve(
      rows.find((r) => r.watcherId === watcherId && r.type === type && r.status !== "recovered") ??
        null,
    ),
  );
  vi.spyOn(repository, "openForWatcherInTx").mockImplementation((_tx, watcherId) =>
    Promise.resolve(rows.filter((r) => r.watcherId === watcherId && r.status !== "recovered")),
  );
  vi.spyOn(repository, "createInTx").mockImplementation(
    (_tx, projectId, watcherId, type, at, nextRetryAt) => {
      const row: WatcherFailureRow = {
        id: `failure-${++seq}` as WatcherFailureId,
        projectId,
        watcherId,
        type,
        status: "error",
        retryCount: 0n,
        firstFailedAt: at,
        lastFailedAt: at,
        nextRetryAt,
        recoveredAt: null,
        createdAt: at,
      };
      rows.push(row);
      return Promise.resolve(row);
    },
  );
  vi.spyOn(repository, "groupInTx").mockImplementation((_tx, row, at, nextRetryAt) => {
    const retryCount = row.retryCount + 1n;
    Object.assign(row, {
      retryCount,
      status: retryCount >= 10n ? "error" : "retrying",
      lastFailedAt: at > row.lastFailedAt ? at : row.lastFailedAt,
      nextRetryAt,
    });
    return Promise.resolve(row);
  });
  vi.spyOn(repository, "recoverInTx").mockImplementation((_tx, row, at) => {
    Object.assign(row, { status: "recovered", recoveredAt: at, nextRetryAt: null });
    return Promise.resolve(row);
  });
  return { repository, rows };
}
function setup(enabled = true) {
  vi.useFakeTimers();
  const row: WatcherRow = {
    id: "019ae000-0000-7000-8000-000000000b01" as WatcherId,
    registryEntryId: "019ae000-0000-7000-8000-000000000a01" as RegistryEntryId,
    projectId: fx.project.chainVault.id,
    environmentId: "019ae000-0000-7000-8000-000000110001" as EnvironmentId,
    chainId: 31337n,
    contractAddress: `0x${"11".repeat(20)}` as Address,
    state: "starting",
    pauseReason: null,
    startBlock: 10n,
    lastIndexedBlock: null,
    lastIndexedBlockHash: null,
    checkpointSavedAt: null,
    confirmations: 1,
    pollIntervalMs: 2000,
    lagThresholdBlocks: 5,
    lastErrorCode: null,
    stateChangedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    createdByUserId: null,
    removedAt: null,
    removedByUserId: null,
  };
  const target: RecoverableWatcher = {
    watcher: row,
    context: {
      watcherId: row.id,
      organizationId: fx.org.chainOpsTeam.id,
      artifactId: "019ae000-0000-7000-8000-000000050001" as ArtifactId,
      contractName: "Escrow",
    },
  };
  const states: string[] = [];
  const repository = new WatchersRepository();
  const find = vi
    .spyOn(repository, "findInTx")
    .mockImplementation(() => Promise.resolve({ ...row }));
  vi.spyOn(repository, "recoverableInTx").mockImplementation(() =>
    Promise.resolve([{ ...target, watcher: { ...row } }]),
  );
  vi.spyOn(repository, "stateInTx").mockImplementation((_tx, _row, state, code) => {
    states.push(state);
    Object.assign(row, { state, lastErrorCode: code });
    return Promise.resolve(true);
  });
  const database = {
    withTransaction: <T>(operation: (tx: Tx) => Promise<T>) => operation({} as Tx),
  } as DatabaseService;
  const head = vi.fn<() => Promise<bigint>>().mockResolvedValue(9n);
  const chain = vi.fn<() => Promise<number>>().mockResolvedValue(31337);
  const rpc = {
    clientFor: vi.fn(() =>
      Promise.resolve({
        ok: true,
        value: { getChainId: chain, getBlockNumber: head },
      }),
    ),
  } as unknown as m1.RpcClientFactory;
  const forJob = vi.fn((payload: JobEnvelope, action: m5.SystemAction | m5.PermissionAction) =>
    Promise.resolve({
      actor: (void action, payload.actor),
      organizationId: payload.orgId,
      projectId: payload.projectId,
      correlationId: payload.correlationId,
    }),
  );
  const permissions = { forJob } as unknown as m5.PermissionService;
  let lifecycle: "active" | "archived" | "deleted" = "active";
  const projects = {
    getLifecycle: () => Promise.resolve(lifecycle),
    assertProjectActiveInTx: () =>
      Promise.resolve(
        lifecycle === "active"
          ? { ok: true, value: undefined }
          : { ok: false, error: { code: "M5_PROJECT_ARCHIVED" } },
      ),
  } as m5.ProjectLifecycleService;
  const failures = makeFailuresRepository();
  const runtime = new WatcherRuntimeService(
    database,
    repository,
    new ConfigService({ CHAINOPS_WATCHERS_ENABLED: enabled }),
    rpc,
    permissions,
    projects,
    {
      index: () => Promise.resolve(row.lastIndexedBlock ?? row.startBlock - 1n),
      forget: vi.fn(),
    } as unknown as EventIndexerService,
    failures.repository,
  );
  runtimes.push(runtime);
  return {
    runtime,
    target,
    row,
    states,
    head,
    chain,
    find,
    forJob,
    failures,
    archive: () => {
      lifecycle = "archived";
    },
  };
}

it("[AC-M3.1.F04-01] a successful initial poll becomes Active without inventing an indexed checkpoint", async () => {
  const test = setup();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  expect(test.states).toEqual(["active"]);
  expect(test.row.lastIndexedBlock).toBeNull();
  expect(test.forJob.mock.calls.some((call) => call[1] === "system.watcher.run")).toBe(true);
});
it("[AC-M3.1.F03-02] three RPC failures disconnect, a successful poll recovers", async () => {
  const test = setup();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  test.head.mockRejectedValue(new Error("unreachable"));
  await vi.advanceTimersByTimeAsync(4000);
  expect(test.row.state).toBe("active");
  await vi.advanceTimersByTimeAsync(2000);
  expect(test.row.state).toBe("disconnected");
  test.head.mockResolvedValue(9n);
  await vi.advanceTimersByTimeAsync(2000);
  expect(test.row.state).toBe("active");
  expect(test.row.lastErrorCode).toBeNull();
});
it("[AC-M3.1.F04-01] a watcher becomes Lagging when beyond its configured threshold", async () => {
  const test = setup();
  test.head.mockResolvedValue(20n);
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  expect(test.row.state).toBe("lagging");
});
it("[AC-M3.1.F04-01] a wrong chain is Error and stops further polls", async () => {
  const test = setup();
  test.chain.mockResolvedValue(1);
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  expect(test.row.state).toBe("error");
  expect(test.runtime.loopCount).toBe(0);
  expect(test.head).not.toHaveBeenCalled();
});
it("[AC-M3.1.F01-01] duplicate reconcile and start calls keep one loop on the enabled host", async () => {
  const test = setup();
  await test.runtime.reconcile();
  await test.runtime.reconcile();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  expect(test.runtime.loopCount).toBe(1);
  expect(test.head).toHaveBeenCalledTimes(1);
});
it("[AC-M3.1.F01-01] a disabled watcher host runs no loops", async () => {
  const test = setup(false);
  await test.runtime.reconcile();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(5000);
  expect(test.runtime.loopCount).toBe(0);
  expect(test.head).not.toHaveBeenCalled();
});
it("[AC-M3.1.F01-01] recovery restarts a loop interrupted by a database failure", async () => {
  const test = setup();
  test.find.mockRejectedValueOnce(new Error("database failure"));
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  expect(test.runtime.loopCount).toBe(0);
  await test.runtime.reconcile();
  await vi.advanceTimersByTimeAsync(0);
  expect(test.row.state).toBe("active");
});
it("[AC-M3.1.F01-01] archive pauses the watcher and skips RPC", async () => {
  const test = setup();
  test.archive();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  expect(test.row.state).toBe("paused");
  expect(test.head).not.toHaveBeenCalled();
  expect(test.runtime.loopCount).toBe(0);
});
it("[AC-M3.1.F01-01] shutdown cancels future polls", async () => {
  const test = setup();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  await test.runtime.onApplicationShutdown();
  await vi.advanceTimersByTimeAsync(10000);
  expect(test.head).toHaveBeenCalledTimes(1);
  expect(test.runtime.loopCount).toBe(0);
});
it("[AC-M3.5.F01] a failed poll opens one watcher-failure incident (Error)", async () => {
  const test = setup();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  test.head.mockRejectedValue(new Error("unreachable"));
  await vi.advanceTimersByTimeAsync(2000);
  expect(test.failures.rows).toHaveLength(1);
  expect(test.failures.rows[0]).toMatchObject({
    status: "error",
    retryCount: 0n,
    type: "M1_RPC_ERROR",
    recoveredAt: null,
  });
});
it("[AC-M3.5.F01] many errors in a row make one incident, not many", async () => {
  const test = setup();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  test.head.mockRejectedValue(new Error("unreachable"));
  await vi.advanceTimersByTimeAsync(2000);
  await vi.advanceTimersByTimeAsync(2000);
  await vi.advanceTimersByTimeAsync(2000);
  await vi.advanceTimersByTimeAsync(2000);
  expect(test.failures.rows).toHaveLength(1);
  expect(test.failures.rows[0]!.retryCount).toBe(3n);
  expect(test.failures.rows[0]!.status).toBe("retrying");
});
it("[AC-M3.5.F01] starting the node again recovers the open incident", async () => {
  const test = setup();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  test.head.mockRejectedValue(new Error("unreachable"));
  await vi.advanceTimersByTimeAsync(2000);
  test.head.mockResolvedValue(9n);
  await vi.advanceTimersByTimeAsync(2000);
  expect(test.failures.rows).toHaveLength(1);
  expect(test.failures.rows[0]!.status).toBe("recovered");
  expect(test.failures.rows[0]!.recoveredAt).not.toBeNull();
  expect(test.failures.rows[0]!.nextRetryAt).toBeNull();
});
it("[LATER-M3-002] backoff scheduling only begins once the watcher is already disconnected", async () => {
  const test = setup();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  test.head.mockRejectedValue(new Error("unreachable"));
  await vi.advanceTimersByTimeAsync(2000);
  expect(test.failures.rows[0]!.nextRetryAt).toBeNull();
  await vi.advanceTimersByTimeAsync(2000);
  expect(test.failures.rows[0]!.nextRetryAt).toBeNull();
  await vi.advanceTimersByTimeAsync(2000);
  expect(test.row.state).toBe("disconnected");
  expect(test.failures.rows[0]!.nextRetryAt).not.toBeNull();
});
it("[LATER-M3-002] an incident flips back to Error after enough failed retries", async () => {
  const test = setup();
  test.runtime.start(test.target);
  await vi.advanceTimersByTimeAsync(0);
  test.head.mockRejectedValue(new Error("unreachable"));
  for (let i = 0; i < 15; i++) await vi.advanceTimersByTimeAsync(300000);
  expect(test.failures.rows).toHaveLength(1);
  expect(test.failures.rows[0]!.retryCount).toBeGreaterThanOrEqual(10n);
  expect(test.failures.rows[0]!.status).toBe("error");
});
