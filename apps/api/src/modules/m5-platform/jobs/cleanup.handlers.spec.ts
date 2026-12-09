// The cleanup handlers register their payload provider before the periodic task, at the
// intervals of Jobs-and-Events §2.4 (T-M5-042, #135).
import type { CleanupPayload, m1 } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { CleanupService } from "../application/cleanup.service.js";
import { CleanupIdempotencyKeysHandler } from "./cleanup-idempotency-keys.handler.js";
import { CleanupSessionsHandler } from "./cleanup-sessions.handler.js";

function fakes() {
  const calls: string[] = [];
  const queue = {
    providePeriodicPayloads: vi.fn((name: string) => void calls.push(`provide:${name}`)),
    every: vi.fn<(name: string, seconds: number, run: unknown) => void>((name) => {
      calls.push(`every:${name}`);
    }),
  };
  const cleanup = {
    payloadsFor: vi.fn(() => Promise.resolve([])),
    cleanupSessions: vi.fn(() => Promise.resolve(0)),
    cleanupIdempotencyKeys: vi.fn(() => Promise.resolve(0)),
  };
  return { calls, queue, cleanup };
}

const job = { data: { sweepAt: "2026-12-09T12:00:00.000Z" } as CleanupPayload };

describe("cleanup handlers", () => {
  it("[AC-T-M5-042-05] m5.cleanup-sessions runs daily and calls the session cleanup", async () => {
    const { calls, queue, cleanup } = fakes();
    new CleanupSessionsHandler(
      queue as unknown as m1.QueueService,
      cleanup as unknown as CleanupService,
    ).onModuleInit();
    expect(calls).toEqual(["provide:m5.cleanup-sessions", "every:m5.cleanup-sessions"]);
    expect(queue.every.mock.calls[0]?.[1]).toBe(86_400);
    const run = queue.every.mock.calls[0]?.[2] as (j: typeof job) => Promise<void>;
    await run(job);
    expect(cleanup.cleanupSessions).toHaveBeenCalledWith(job.data);
    expect(cleanup.cleanupIdempotencyKeys).not.toHaveBeenCalled();
  });

  it("[AC-T-M5-042-05] m5.cleanup-idempotency-keys runs hourly and calls the key cleanup", async () => {
    const { calls, queue, cleanup } = fakes();
    new CleanupIdempotencyKeysHandler(
      queue as unknown as m1.QueueService,
      cleanup as unknown as CleanupService,
    ).onModuleInit();
    expect(calls).toEqual([
      "provide:m5.cleanup-idempotency-keys",
      "every:m5.cleanup-idempotency-keys",
    ]);
    expect(queue.every.mock.calls[0]?.[1]).toBe(3_600);
    const run = queue.every.mock.calls[0]?.[2] as (j: typeof job) => Promise<void>;
    await run(job);
    expect(cleanup.cleanupIdempotencyKeys).toHaveBeenCalledWith(job.data);
    expect(cleanup.cleanupSessions).not.toHaveBeenCalled();
  });
});
