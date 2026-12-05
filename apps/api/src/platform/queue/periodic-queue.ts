import { createHash } from "node:crypto";
import type { QueueName, QueuePayloads } from "@chainops/contracts";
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

interface PeriodicWork {
  readonly intervalSeconds: number;
  readonly enqueue: (scheduledAt: Date) => Promise<void>;
  lastSlot?: number;
  running?: Promise<void>;
}

export class PeriodicQueue {
  private readonly work = new Map<PeriodicQueueName, PeriodicWork>();
  private readonly timers: NodeJS.Timeout[] = [];
  private stopping = false;

  register(queue: PeriodicQueueName, work: PeriodicWork): void {
    this.work.set(queue, work);
  }

  start(profile: QueueProfile, wakeWorkers: () => void): void {
    this.stopping = false;
    const now = Date.now();
    for (const [queue, work] of this.work) {
      const cadence = this.cadence(work, profile);
      work.lastSlot = periodicQueues[queue].onStart ? undefined : Math.floor(now / cadence);
      this.tick(queue, work, cadence, now);
      if (profile === "standard") {
        this.timers.push(setInterval(() => this.tick(queue, work, cadence, Date.now()), cadence));
      }
    }
    if (profile === "neon") {
      this.timers.push(
        setInterval(() => {
          wakeWorkers();
          const now = Date.now();
          for (const [queue, work] of this.work)
            this.tick(queue, work, this.cadence(work, profile), now);
        }, hourlySweepSeconds * 1_000),
      );
    }
  }

  async stop(): Promise<void> {
    this.stopping = true;
    for (const timer of this.timers.splice(0)) clearInterval(timer);
    const pending = [...this.work.values()].flatMap(({ running }) => (running ? [running] : []));
    await Promise.all(pending);
  }

  private cadence(work: PeriodicWork, profile: QueueProfile): number {
    const seconds =
      profile === "neon"
        ? Math.max(work.intervalSeconds, hourlySweepSeconds)
        : work.intervalSeconds;
    return seconds * 1_000;
  }

  private tick(queue: PeriodicQueueName, work: PeriodicWork, cadence: number, now: number): void {
    const slot = Math.floor(now / cadence);
    if (this.stopping || work.running || (work.lastSlot !== undefined && work.lastSlot >= slot))
      return;
    work.lastSlot = slot;
    work.running = work
      .enqueue(new Date(slot * cadence))
      .catch(() => console.error(`Periodic queue dispatch failed: ${queue}`))
      .finally(() => {
        work.running = undefined;
      });
  }
}

export function periodicJobId(queue: PeriodicQueueName, orgId: string, scheduledAt: Date): string {
  // An opaque UUIDv8 keeps duplicate starts and overlapping workers in the same pg-boss row.
  const digest = createHash("sha256")
    .update(`chainops:periodic:${queue}:${orgId}:${scheduledAt.toISOString()}`)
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
