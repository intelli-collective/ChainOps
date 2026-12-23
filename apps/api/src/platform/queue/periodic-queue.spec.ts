import { Logger } from "@nestjs/common";
import { afterEach, expect, it, vi } from "vitest";
import { PeriodicQueue, periodicJobId } from "./periodic-queue.js";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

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
  expect(cleanup).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(23 * 3_600_000);
  expect(cleanup).toHaveBeenCalledTimes(2);
  await scheduler.stop();
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(wake).toHaveBeenCalledTimes(24);
});

it("[JOB-14] runs a daily task at start and again on the next wall-clock boundary", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-05T23:00:00Z"));
  const scheduler = new PeriodicQueue();
  const cleanup = vi
    .fn<(at: Date, startId?: string) => Promise<void>>()
    .mockResolvedValue(undefined);
  scheduler.register("m5.cleanup-sessions", { intervalSeconds: 86_400, enqueue: cleanup });
  scheduler.start("standard", vi.fn());

  expect(cleanup).toHaveBeenCalledExactlyOnceWith(new Date("2026-12-05T00:00:00Z"), undefined);
  await vi.advanceTimersByTimeAsync(3_600_000);
  expect(cleanup).toHaveBeenLastCalledWith(new Date("2026-12-06T00:00:00Z"), undefined);
  await scheduler.stop();
});

it("[JOB-14] does not skip a window when a timer fires before the wall-clock boundary", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-05T00:00:00Z"));
  const scheduler = new PeriodicQueue();
  const recovery = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  scheduler.register("m3.recover-watchers", { intervalSeconds: 300, enqueue: recovery });
  scheduler.start("standard", vi.fn());
  await vi.advanceTimersByTimeAsync(0);

  // The wall clock steps back, so the pending timer fires 50 ms early.
  vi.setSystemTime(Date.now() - 50);
  await vi.advanceTimersByTimeAsync(300_000);
  expect(recovery).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(50);
  expect(recovery).toHaveBeenCalledTimes(2);
  await scheduler.stop();
});

it.each([
  ["standard", 60_000],
  ["neon", 3_600_000],
] as const)(
  "[JOB-14] retries a failed dispatch in the same window (%s)",
  async (profile, delay) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-05T00:00:00Z"));
    const log = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    const scheduler = new PeriodicQueue();
    const cleanup = vi
      .fn<(at: Date, startId?: string) => Promise<void>>()
      .mockRejectedValueOnce(new TypeError("secret detail"))
      .mockResolvedValue(undefined);
    scheduler.register("m5.cleanup-sessions", { intervalSeconds: 86_400, enqueue: cleanup });
    scheduler.start(profile, vi.fn());

    await vi.advanceTimersByTimeAsync(delay - 1);
    expect(cleanup).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(cleanup).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(delay);
    expect(cleanup).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledExactlyOnceWith({
      event: "queue.periodic_dispatch_failed",
      queue: "m5.cleanup-sessions",
      reason: "TypeError",
    });
    await scheduler.stop();
  },
);

it("[ADR-008 rule 6] stops waiting for a hung provider", async () => {
  vi.useFakeTimers();
  const scheduler = new PeriodicQueue();
  scheduler.register("m3.recover-watchers", {
    intervalSeconds: 300,
    enqueue: () => new Promise<void>(() => {}),
  });
  scheduler.start("standard", vi.fn());
  const stopped = vi.fn();
  void scheduler.stop().then(stopped);
  await vi.advanceTimersByTimeAsync(5_000);
  expect(stopped).toHaveBeenCalledOnce();
});

it("[JOB-09] keeps a stable periodic id per queue, organization and window", () => {
  const queue = "m3.recover-watchers";
  const now = new Date("2026-12-05T00:00:00Z");
  const id = periodicJobId(queue, "org-a", now);
  expect(periodicJobId(queue, "org-a", now)).toBe(id);
  expect(periodicJobId(queue, "org-b", now)).not.toBe(id);
  expect(periodicJobId(queue, "org-a", new Date("2026-12-05T01:00:00Z"))).not.toBe(id);
  expect(periodicJobId(queue, "org-a", now, "second-start")).not.toBe(id);
});
