import type {
  CallContext,
  InitWatcherPayload,
  JobId,
  RecoverWatchersPayload,
  StartWatcherPayload,
  StopWatcherPayload,
  m1,
  m5,
} from "@chainops/contracts";
import { expect, it, vi } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type { InitWatcherService } from "../application/init-watcher.service.js";
import type { WatcherRuntimeService } from "../application/watcher-runtime.service.js";
import type { WatchersRepository } from "../infra/watchers.repository.js";
import { WatchersHandler } from "./watchers.handler.js";

function setup(enabled = true) {
  const queue = {
    register: vi.fn(),
    providePeriodicPayloads: vi.fn(),
    every: vi.fn<m1.QueueService["every"]>(),
  };
  const forJob = vi.fn<() => Promise<CallContext>>().mockRejectedValue(new Error("Denied"));
  const initialize = vi.fn();
  const reconcile = vi.fn().mockResolvedValue(undefined);
  const pauseInTx = vi.fn();
  const handler = new WatchersHandler(
    queue as unknown as m1.QueueService,
    { forJob } as unknown as m5.PermissionService,
    { initialize } as unknown as InitWatcherService,
    { enabled, reconcile } as unknown as WatcherRuntimeService,
    { withTransaction: <T>(op: (tx: Tx) => Promise<T>) => op({} as Tx) } as DatabaseService,
    { pauseInTx } as unknown as WatchersRepository,
  );
  return { handler, queue, forJob, initialize, reconcile, pauseInTx };
}
it("[AC-M3.1.F01-01] the designated host registers init and periodic recovery, never a poll queue", () => {
  const test = setup();
  test.handler.onModuleInit();
  expect(test.queue.register).toHaveBeenCalledWith("m3.init-watcher", expect.any(Function));
  expect(test.queue.every).toHaveBeenCalledWith("m3.recover-watchers", 300, expect.any(Function));
  expect(test.queue.register).toHaveBeenCalledWith("m3.stop-watcher", expect.any(Function));
  expect(test.queue.register).toHaveBeenCalledWith("m3.start-watcher", expect.any(Function));
  expect(test.queue.register).toHaveBeenCalledTimes(3);
});

it("[AC-M3.1.F01-01] denied stop never reconciles or writes", async () => {
  const test = setup();
  await expect(
    test.handler.pause({
      actor: { kind: "system", component: "m3.watcher" },
    } as StopWatcherPayload),
  ).rejects.toThrow("Denied");
  expect(test.reconcile).not.toHaveBeenCalled();
});

it("[AC-M3.1.F01-01] stop waits for an in-flight init and replay remains serialized", async () => {
  const test = setup();
  test.forJob.mockResolvedValue({ organizationId: fx.org.chainOpsTeam.id } as CallContext);
  const entered = Promise.withResolvers<void>();
  const insert = Promise.withResolvers<void>();
  const order: string[] = [];
  test.initialize.mockImplementation(async () => {
    entered.resolve();
    await insert.promise;
    order.push("insert");
  });
  test.pauseInTx.mockImplementation(() => {
    order.push("pause");
    return Promise.resolve();
  });
  const payload = {
    orgId: fx.org.chainOpsTeam.id,
    projectId: fx.project.chainVault.id,
    registryEntryId: fx.project.chainVault.id,
    actor: { kind: "system", component: "m3.watcher" },
  } as unknown as InitWatcherPayload;
  const init = test.handler.initialize(payload);
  await entered.promise;
  const stop = test.handler.pause({ ...payload, reason: "superseded" });
  expect(test.pauseInTx).not.toHaveBeenCalled();
  insert.resolve();
  await Promise.all([init, stop]);
  await test.handler.pause({ ...payload, reason: "superseded" });
  expect(order).toEqual(["insert", "pause", "pause"]);
});
it("[AC-M3.1.F01-01] a disabled host consumes no watcher jobs", () => {
  const test = setup(false);
  test.handler.onModuleInit();
  expect(test.queue.register).not.toHaveBeenCalled();
  expect(test.queue.every).not.toHaveBeenCalled();
});
it("[AC-M3.1.F01-01] denied init checks permissions before initialization or recovery", async () => {
  const test = setup();
  await expect(
    test.handler.initialize({ projectId: fx.project.chainVault.id } as InitWatcherPayload),
  ).rejects.toThrow("Denied");
  expect(test.forJob).toHaveBeenCalledTimes(1);
  expect(test.initialize).not.toHaveBeenCalled();
  expect(test.reconcile).not.toHaveBeenCalled();
});
it("[AC-M3.1.F01-01] denied recovery never starts loops", async () => {
  const test = setup();
  await expect(
    test.handler.recover({ orgId: fx.org.chainOpsTeam.id } as RecoverWatchersPayload),
  ).rejects.toThrow("Denied");
  expect(test.forJob).toHaveBeenCalledTimes(1);
  expect(test.reconcile).not.toHaveBeenCalled();
});

it("[AC-M3.1.F01-01] startup recovery reconciles the authorized tenant through the queue", async () => {
  const test = setup();
  test.forJob.mockResolvedValue({} as CallContext);
  test.handler.onModuleInit();
  expect(test.reconcile).not.toHaveBeenCalled();
  const recover = test.queue.every.mock.calls[0]![2];
  const payload = { orgId: fx.org.chainOpsTeam.id } as RecoverWatchersPayload;
  await recover({
    id: "019ae000-0000-7000-8000-000000000e01" as JobId,
    queue: "m3.recover-watchers",
    data: payload,
    retryCount: 0,
  });
  expect(test.forJob).toHaveBeenCalledWith(payload, "system.watcher.lifecycle");
  expect(test.reconcile).toHaveBeenCalledExactlyOnceWith(payload.orgId);
});

const startPayload = {
  v: 1,
  actor: { kind: "user", userId: fx.user.pm.id },
  orgId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  watcherId: "019ae000-0000-7000-8000-000000000c21",
  cause: "user_resume",
} as StartWatcherPayload;

it("[#272] a refused resume job (no watcher.manage or archived) never starts a loop", async () => {
  const test = setup();
  await expect(test.handler.start(startPayload)).rejects.toThrow("Denied");
  expect(test.forJob).toHaveBeenCalledWith(startPayload, "watcher.manage");
  expect(test.reconcile).not.toHaveBeenCalled();
});

it("[#272] a resume job delivered twice only reconciles the tenant again", async () => {
  const test = setup();
  test.forJob.mockResolvedValue({ organizationId: fx.org.chainOpsTeam.id } as CallContext);
  await test.handler.start(startPayload);
  await test.handler.start(startPayload);
  expect(test.reconcile).toHaveBeenCalledTimes(2);
  expect(test.reconcile).toHaveBeenCalledWith(fx.org.chainOpsTeam.id);
  expect(test.pauseInTx).not.toHaveBeenCalled();
});
