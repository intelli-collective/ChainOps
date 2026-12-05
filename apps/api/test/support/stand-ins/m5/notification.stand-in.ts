// Stand-in for M5's C-005 notification API (TST-10, TST-11; ADR-028 rules 5–7).
// In memory only: it keeps every published notification so another module's test can assert
// "notification Y published". Delivery (`m5.deliver-notification`) is not simulated.
import type {
  CallContext,
  JobId,
  m5,
  NotificationEventId,
  NotificationType,
  Tx,
} from "@chainops/contracts";

type NotificationService = m5.NotificationService;
type NotificationPublishInput<T extends NotificationType = NotificationType> =
  m5.NotificationPublishInput<T>;

/** One published notification with the context and the job ID the stand-in returned. */
export interface PublishedNotification<T extends NotificationType = NotificationType> {
  readonly ctx: CallContext;
  readonly input: NotificationPublishInput<T>;
  readonly jobId: JobId;
}

export class NotificationStandIn implements NotificationService {
  /** Every published notification, oldest first; one entry per `eventId`. */
  readonly published: PublishedNotification[] = [];
  private failure: Error | undefined;

  /** Test helper: make the next publishes throw (C-005: an enqueue failure rolls back the change). */
  failWith(error: Error | undefined): this {
    this.failure = error;
    return this;
  }

  publishInTx<T extends NotificationType>(
    _tx: Tx,
    ctx: CallContext,
    input: NotificationPublishInput<T>,
  ): Promise<JobId> {
    if (this.failure) return Promise.reject(this.failure);
    // `eventId` is the singletonKey of `m5.deliver-notification` (C-005).
    // ASSUMPTION: a repeated `eventId` returns the first job's ID and queues nothing new.
    const existing = this.published.find((p) => p.input.eventId === input.eventId);
    if (existing) return Promise.resolve(existing.jobId);
    const n = this.published.length + 1;
    const jobId = `019ae000-0000-7000-8000-${n.toString(16).padStart(12, "b")}` as JobId;
    this.published.push({ ctx, input, jobId });
    return Promise.resolve(jobId);
  }

  /** Test helper: the notifications of this type, oldest first, typed by type. */
  publishedOf<T extends NotificationType>(type: T): ReadonlyArray<NotificationPublishInput<T>> {
    return this.published
      .map((p) => p.input)
      .filter((input): input is NotificationPublishInput<T> => input.type === type);
  }

  /** Test helper: the published event IDs, oldest first. */
  eventIds(): ReadonlyArray<NotificationEventId> {
    return this.published.map((p) => p.input.eventId);
  }
}
