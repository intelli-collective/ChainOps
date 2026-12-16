// @provider m1
// @consumers m1, m2, m3, m5
// C-006 queue service (contracts.d.ts §8; ADR-008). Payloads and queue names: jobs/ (T-P-005).
import type { JobId, Tx } from "../common/index.js";
import type { ModulePrefix, QueueName, QueuePayloads } from "../jobs/index.js";

/** pg-boss send options exposed by the wrapper (ADR-008 rules 14–16; ADR-017 rule 4.3). */
export interface SendOptions {
  readonly singletonKey?: string;
  readonly startAfterSeconds?: number;
}

/** Registry entry for one queue (ADR-008 rule 3, JOB-03). */
export interface QueueDefinition<Q extends QueueName = QueueName> {
  readonly name: Q;
  readonly owner: ModulePrefix;
  readonly policy: "standard" | "key_strict_fifo";
  readonly retryLimit: number;
  readonly retryDelaySeconds: number;
  readonly retryDelayMaxSeconds: number;
  readonly retryBackoff: boolean;
  readonly expireInSeconds: number;
  readonly deleteAfterSeconds: number;
  readonly heartbeatSeconds?: number;
  readonly deadLetter: `${Q}.dead`;
  /** Required when any value differs from the ADR-008 rule 14 defaults. */
  readonly overrideReason?: string;
}

export interface JobContext<Q extends QueueName> {
  readonly id: JobId;
  readonly queue: Q;
  readonly data: QueuePayloads[Q];
  readonly retryCount: number;
}

/** A job that failed for good, read from its queue's dead letter (ADR-008 rule 12). */
export interface DeadLetterContext<Q extends QueueName> extends JobContext<Q> {
  /** The failed job on the source queue. It holds a `key_strict_fifo` key until deleted. */
  readonly sourceJobId: JobId;
}

/** Queues the worker may schedule with `every` (Jobs-and-Events.md §2, "Periodic"). */
export type PeriodicQueueName =
  | "m1.sweep-orphan-containers"
  | "m3.recover-watchers"
  | "m5.cleanup-idempotency-keys"
  | "m5.cleanup-sessions";

/** Builds one payload per organization for a scheduling window; the owning module supplies the IDs. */
export type PeriodicPayloadProvider<Q extends PeriodicQueueName> = (
  scheduledAt: Date,
) => Promise<ReadonlyArray<QueuePayloads[Q]>>;

/**
 * C-006 — Queue service (only M1's QueueService imports pg-boss; ADR-008 rule 2).
 * @provider m1  @consumers m1, m2, m3, m4, m5
 * @mode `sendInTx` is sync inside the caller's transaction (outbox); handlers run only in the worker.
 * DI token: QUEUE_SERVICE.
 */
export interface QueueService {
  sendInTx<Q extends QueueName>(
    tx: Tx,
    queue: Q,
    payload: QueuePayloads[Q],
    options?: SendOptions,
  ): Promise<JobId>;
  /** Worker only. */
  register<Q extends QueueName>(queue: Q, handler: (job: JobContext<Q>) => Promise<void>): void;
  /** Worker only. Handles the jobs of `<queue>.dead`; delivery is at least once. */
  onDeadLetter<Q extends QueueName>(
    queue: Q,
    handler: (job: DeadLetterContext<Q>) => Promise<void>,
  ): void;
  /** Worker only. Removes a settled job; for a failed job this releases its singleton key. */
  deleteJob(queue: QueueName, id: JobId): Promise<void>;
  /** Worker only. Call once per periodic queue, before `every` and before the worker starts. */
  providePeriodicPayloads<Q extends PeriodicQueueName>(
    queue: Q,
    provider: PeriodicPayloadProvider<Q>,
  ): void;
  /** Worker only. Periodic work; aligned hourly sweep on DB_PROFILE=neon (ADR-008 rules 7, 10). */
  every<Q extends QueueName>(
    queue: Q,
    intervalSeconds: number,
    handler: (job: JobContext<Q>) => Promise<void>,
  ): void;
}
