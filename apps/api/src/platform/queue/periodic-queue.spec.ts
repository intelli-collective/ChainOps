import { afterEach, expect, it, vi } from "vitest";
import { PeriodicQueue, periodicJobId } from "./periodic-queue.js";

afterEach(() => vi.useRealTimers());

it("[JOB-14] aligns due work and worker wake-ups on the Neon hourly sweep", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-05T00:00:00Z"));
  const scheduler = new PeriodicQueue();
  const recovery = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const cleanup = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  const wake = vi.fn();
  scheduler.register("m3.recover-watchers", { intervalSeconds: 300, enqueue: recovery });
  scheduler.register("m5.cleanup-sessions", { intervalSeconds: 86_400, enqueue: cleanup });
  scheduler.start("neon", wake);

  expect(recovery).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(3_599_000);
  expect(recovery).toHaveBeenCalledTimes(1);
  expect(wake).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(recovery).toHaveBeenCalledTimes(2);
  expect(wake).toHaveBeenCalledTimes(1);
  expect(cleanup).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(23 * 3_600_000);
  expect(cleanup).toHaveBeenCalledTimes(1);
  await scheduler.stop();
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(wake).toHaveBeenCalledTimes(24);
});

it("[JOB-09] keeps a stable periodic id per queue, organization and window", () => {
  const queue = "m3.recover-watchers";
  const now = new Date("2026-12-05T00:00:00Z");
  const id = periodicJobId(queue, "org-a", now);
  expect(periodicJobId(queue, "org-a", now)).toBe(id);
  expect(periodicJobId(queue, "org-b", now)).not.toBe(id);
  expect(periodicJobId(queue, "org-a", new Date("2026-12-05T01:00:00Z"))).not.toBe(id);
});
