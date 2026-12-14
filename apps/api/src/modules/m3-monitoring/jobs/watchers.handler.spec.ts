import type {
  CallContext,
  InitWatcherPayload,
  JobId,
  RecoverWatchersPayload,
  m1,
  m5,
} from "@chainops/contracts";
import { expect, it, vi } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import type { InitWatcherService } from "../application/init-watcher.service.js";
import type { WatcherRuntimeService } from "../application/watcher-runtime.service.js";
import { WatchersRepository } from "../infra/watchers.repository.js";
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
  const handler = new WatchersHandler(
    queue as unknown as m1.QueueService,
    { forJob } as unknown as m5.PermissionService,
    { initialize } as unknown as InitWatcherService,
    { enabled, reconcile } as unknown as WatcherRuntimeService,
    {} as DatabaseService,
    new WatchersRepository(),
  );
  return { handler, queue, forJob, initialize, reconcile };
}
it("[AC-M3.1.F01-01] the designated host registers init and periodic recovery, never a poll queue", () => {
  const test = setup();
  test.handler.onModuleInit();
  expect(test.queue.register).toHaveBeenCalledWith("m3.init-watcher", expect.any(Function));
  expect(test.queue.every).toHaveBeenCalledWith("m3.recover-watchers", 300, expect.any(Function));
  expect(test.queue.register).toHaveBeenCalledTimes(1);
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
