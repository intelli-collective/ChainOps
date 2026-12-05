import { afterEach, describe, expect, it, vi } from "vitest";
import { READINESS_CHECK_TIMEOUT_MS, ReadinessService } from "./readiness.service.js";

afterEach(() => vi.useRealTimers());

function service(ping: () => Promise<unknown>, profile: "standard" | "neon" = "standard") {
  let now = 0;
  const readiness = new ReadinessService(
    ping,
    () => true,
    profile,
    () => now,
  );
  return { readiness, advance: (ms: number) => (now += ms) };
}

describe("ReadinessService", () => {
  it("[AC-T-P-009-03] is not ready while the database is unreachable", async () => {
    const ping = vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED"));
    const { readiness } = service(ping);

    await expect(readiness.isReady()).resolves.toBe(false);
  });

  it("[AC-T-P-009-03] is not ready when the database check hangs", async () => {
    vi.useFakeTimers();
    const { readiness } = service(() => new Promise(() => {}));

    const ready = readiness.isReady();
    await vi.advanceTimersByTimeAsync(READINESS_CHECK_TIMEOUT_MS);

    await expect(ready).resolves.toBe(false);
  });

  it("does not start a second database query while a timed-out one still retries", async () => {
    vi.useFakeTimers();
    const ping = vi.fn(() => new Promise(() => {}));
    const { readiness, advance } = service(ping);

    const first = readiness.isReady();
    await vi.advanceTimersByTimeAsync(READINESS_CHECK_TIMEOUT_MS);
    await expect(first).resolves.toBe(false);
    advance(10_000);
    const second = readiness.isReady();
    await vi.advanceTimersByTimeAsync(READINESS_CHECK_TIMEOUT_MS);

    await expect(second).resolves.toBe(false);
    expect(ping).toHaveBeenCalledOnce();
  });

  it("is not ready while the queue is stopped", async () => {
    const readiness = new ReadinessService(
      async () => {},
      () => false,
      "standard",
    );

    await expect(readiness.isReady()).resolves.toBe(false);
  });

  it("[HLT-02] reuses the cached result for 10 s on standard", async () => {
    const ping = vi.fn().mockResolvedValue(undefined);
    const { readiness, advance } = service(ping);

    await readiness.isReady();
    advance(9_999);
    await readiness.isReady();
    expect(ping).toHaveBeenCalledOnce();

    advance(1);
    await readiness.isReady();
    expect(ping).toHaveBeenCalledTimes(2);
  });

  it("[HLT-02] reuses the cached result for 10 min on neon", async () => {
    const ping = vi.fn().mockResolvedValue(undefined);
    const { readiness, advance } = service(ping, "neon");

    await readiness.isReady();
    advance(599_999);
    await readiness.isReady();
    expect(ping).toHaveBeenCalledOnce();
  });

  it("recovers once the database answers again", async () => {
    const ping = vi.fn().mockRejectedValueOnce(new Error("down")).mockResolvedValue(undefined);
    const { readiness, advance } = service(ping);

    await expect(readiness.isReady()).resolves.toBe(false);
    advance(10_000);
    await expect(readiness.isReady()).resolves.toBe(true);
  });

  it("shares one database query between concurrent probes", async () => {
    const ping = vi.fn().mockResolvedValue(undefined);
    const { readiness } = service(ping);

    await Promise.all([readiness.isReady(), readiness.isReady(), readiness.isReady()]);
    expect(ping).toHaveBeenCalledOnce();
  });
});
