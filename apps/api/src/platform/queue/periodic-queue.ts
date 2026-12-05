import { createHash, randomUUID } from "node:crypto";
import type { QueueName, QueuePayloads } from "@chainops/contracts";
import { PlatformError } from "../errors/platform.error.js";
import { hourlySweepSeconds, type QueueProfile } from "./queue-profile.js";

const periodicQueues = {
  "m1.sweep-orphan-containers": { actor: "m1.orphan-sweeper", onStart: true },
  "m3.recover-watchers": { actor: "m3.watcher-recovery", onStart: true },
  "m5.cleanup-idempotency-keys": { actor: "platform.maintenance", onStart: false },
  "m5.cleanup-sessions": { actor: "platform.maintenance", onStart: false },
} as const;

export type PeriodicQueueName = keyof typeof periodicQueues;

/** The owning worker module supplies real org IDs through its approved data source. */
export type PeriodicPayloadProvider<Q extends PeriodicQueueName> = (
  scheduledAt: Date,
) => Promise<readonly QueuePayloads[Q][]>;

export function isPeriodicQueue(queue: QueueName): queue is PeriodicQueueName {
  return Object.hasOwn(periodicQueues, queue);
}

const retryMilliseconds = 60_000;
// Leaves room inside the 45 s Compose grace period (ADR-008 rule 6).
const stopWaitMilliseconds = 5_000;

interface PeriodicWork {
  readonly intervalSeconds: number;
  /** `startId` is set until the start-up dispatch succeeds. */
  readonly enqueue: (scheduledAt: Date, startId?: string) => Promise<void>;
}

interface PeriodicState extends PeriodicWork {
  lastSlot?: number;
  startId?: string;
  running?: Promise<void>;
  retry?: NodeJS.Timeout;
}

export class PeriodicQueue {
  private readonly work = new Map<PeriodicQueueName, PeriodicState>();
  private readonly timers = new Map<PeriodicQueueName | "sweep", NodeJS.Timeout>();
  private stopping = false;

  get isStopping(): boolean {
    return this.stopping;
  }

  register(queue: PeriodicQueueName, work: PeriodicWork): void {
    this.work.set(queue, { ...work });
  }

  start(profile: QueueProfile, wakeWorkers: () => void): void {
    this.stopping = false;
    for (const [queue, work] of this.work) {
      work.lastSlot = undefined;
      work.running = undefined;
      // A restart inside a window must not be swallowed by the job the previous process inserted.
      // Other queues keep the stable id, so a start only fills a window that has no job yet.
      work.startId = periodicQueues[queue].onStart ? randomUUID() : undefined;
      this.tick(queue, work, profile);
      if (profile === "standard") {
        this.atEachBoundary(queue, this.cadence(work, profile), () =>
          this.tick(queue, work, profile),
        );
      }
    }
    if (profile === "neon") {
      this.atEachBoundary("sweep", hourlySweepSeconds * 1_000, () => {
        wakeWorkers();
        for (const [queue, work] of this.work) this.tick(queue, work, profile);
      });
    }
  }

  async stop(): Promise<void> {
    this.stopping = true;
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    for (const work of this.work.values()) clearTimeout(work.retry);
    const pending = [...this.work.values()].flatMap(({ running }) => (running ? [running] : []));
    if (!pending.length) return;
    let limit: NodeJS.Timeout | undefined;
    await Promise.race([
      Promise.all(pending),
      new Promise<void>((resolve) => {
        limit = setTimeout(resolve, stopWaitMilliseconds);
      }),
    ]);
    clearTimeout(limit);
  }

  // Slots follow the wall clock, so each delay is measured to the next boundary. A timer that
  // fires early sees the old slot and is scheduled again for the remainder.
  private atEachBoundary(key: PeriodicQueueName | "sweep", cadence: number, run: () => void): void {
    this.timers.set(
      key,
      setTimeout(
        () => {
          run();
          this.atEachBoundary(key, cadence, run);
        },
        cadence - (Date.now() % cadence),
      ),
    );
  }

  private cadence(work: PeriodicWork, profile: QueueProfile): number {
    const seconds =
      profile === "neon"
        ? Math.max(work.intervalSeconds, hourlySweepSeconds)
        : work.intervalSeconds;
    return seconds * 1_000;
  }

  private tick(queue: PeriodicQueueName, work: PeriodicState, profile: QueueProfile): void {
    const cadence = this.cadence(work, profile);
    const slot = Math.floor(Date.now() / cadence);
    if (this.stopping || work.running || (work.lastSlot !== undefined && work.lastSlot >= slot))
      return;
    clearTimeout(work.retry);
    work.running = work
      .enqueue(new Date(slot * cadence), work.startId)
      .then(() => {
        work.lastSlot = slot;
        work.startId = undefined;
      })
      .catch((error: unknown) => {
        const reason =
          error instanceof PlatformError
            ? error.code
            : error instanceof Error
              ? error.name
              : "unknown";
        console.error(`Periodic queue dispatch failed: ${queue} reason=${reason}`);
        // On neon the next hourly sweep retries, so a failure never adds a database wake-up.
        if (!this.stopping && profile === "standard" && cadence > retryMilliseconds) {
          work.retry = setTimeout(() => this.tick(queue, work, profile), retryMilliseconds);
        }
      })
      .finally(() => {
        work.running = undefined;
      });
  }
}

export function periodicJobId(
  queue: PeriodicQueueName,
  orgId: string,
  scheduledAt: Date,
  startId?: string,
): string {
  // An opaque UUIDv8 keeps duplicate starts and overlapping workers in the same pg-boss row.
  const digest = createHash("sha256")
    .update(`chainops:periodic:${queue}:${orgId}:${scheduledAt.toISOString()}:${startId ?? ""}`)
    .digest("hex");
  return `${digest.slice(0, 8)}-${digest.slice(8, 12)}-8${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
}

export function assertPeriodicActor(
  queue: PeriodicQueueName,
  payload: QueuePayloads[PeriodicQueueName],
): void {
  if (payload.actor.kind !== "system" || payload.actor.component !== periodicQueues[queue].actor) {
    throw new Error(`Unexpected system actor for periodic queue ${queue}`);
  }
}
