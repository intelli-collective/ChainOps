// @provider m5
// @consumers m1, m2, m3, m4
// C-005 notification API (contracts.d.ts §7; ADR-028 rules 5–7). `NotificationDataByType` and
// `RecipientHints` are declared in jobs/notifications.ts (the delivery payload needs them) and
// re-exported here; `NotificationType` is declared in common/enums.ts.
import type {
  CallContext,
  JobId,
  NotificationEventId,
  NotificationType,
  OrganizationId,
  ProjectId,
  ResourceRef,
  Tx,
} from "../common/index.js";
import type { NotificationDataByType, RecipientHints } from "../jobs/index.js";

export type { NotificationType } from "../common/index.js";
export type { NotificationDataByType, RecipientHints } from "../jobs/index.js";

export interface NotificationPublishInput<T extends NotificationType = NotificationType> {
  /** Stable per business event; singletonKey of `m5.deliver-notification`. */
  readonly eventId: NotificationEventId;
  readonly type: T;
  readonly organizationId: OrganizationId;
  readonly projectId: ProjectId;
  readonly resource: ResourceRef;
  readonly hints: RecipientHints;
  /** No secrets (ADR-028 rule 5.4). */
  readonly display: { readonly title: string; readonly body: string };
  /** App-relative link from `packages/contracts` link builders (ADR-003). */
  readonly link: string;
  readonly data: NotificationDataByType[T];
}

/**
 * C-005 — Notification API.
 * @provider m5  @consumers m1, m2, m3, m4
 * @mode producer call is sync inside the business transaction; delivery is the job `m5.deliver-notification`.
 * DI token: NOTIFICATION_SERVICE.
 */
export interface NotificationService {
  publishInTx<T extends NotificationType>(
    tx: Tx,
    ctx: CallContext,
    input: NotificationPublishInput<T>,
  ): Promise<JobId>;
}
