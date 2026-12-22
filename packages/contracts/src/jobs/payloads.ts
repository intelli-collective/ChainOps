// @provider m1 (envelope and queue mechanism, C-006); each payload is owned by its queue's module
// @consumers m1, m2, m3, m5
// Job envelope and one payload per queue (contracts.d.ts §8, Jobs-and-Events.md §2). Payloads carry
// IDs only; never secrets, URLs or copied state (ADR-008 rule 13). Unknown keys are rejected (BE-32).
// A payload change is a `v` bump or a new queue (JOB-05).
import { z } from "zod";
import type { Actor, ResourceRef } from "../common/context.js";
import type {
  Address,
  ArtifactId,
  BlockNumberString,
  ChainId,
  CorrelationId,
  DeploymentAttemptId,
  EnvironmentId,
  InvitationId,
  IsoUtcString,
  NotificationEventId,
  OrganizationId,
  ProjectId,
  RegistryEntryId,
  RunId,
  UserId,
  Uuid,
  WatcherId,
  WebhookDeliveryId,
} from "../common/brands.js";
import type { NotificationType, WatcherPauseReason } from "../common/enums.js";
import { AUDIT_RESOURCE_TYPE_VALUES, NOTIFICATION_TYPE_VALUES } from "../common/enums.js";
import {
  actor,
  address,
  blockNumberString,
  chainId,
  correlationId,
  isoUtc,
  uuidOf,
} from "../common/zod.js";
import type { NotificationDataByType, RecipientHints } from "./notifications.js";
import { NOTIFICATION_DATA_SCHEMAS, recipientHints } from "./notifications.js";
import type { QueueName } from "./queue-names.js";

/** Envelope every job payload extends (ADR-008 rule 13). IDs only; never secrets, URLs or copied state. */
export interface JobEnvelope {
  readonly v: 1;
  readonly correlationId: CorrelationId;
  readonly actor: Actor;
  readonly orgId: OrganizationId;
  readonly projectId?: ProjectId;
}

export interface ExecuteRunPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly runId: RunId;
}
export interface CancelRunPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly reason: "user" | "project_archived";
}
export interface CancelRunsForArchivePayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly archiveOperationId: Uuid;
}
export interface SweepOrphanContainersPayload extends JobEnvelope {
  readonly sweepAt: IsoUtcString;
}
export interface GenerateWalletPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly environmentId: EnvironmentId;
  readonly walletGeneration: number;
  readonly cause: "environment_created" | "key_replaced";
}
export interface ProcessGitHubEventPayload extends JobEnvelope {
  readonly webhookDeliveryId: WebhookDeliveryId;
}
/** C-021 — submit job; queue policy key_strict_fifo, singletonKey `<chainId>:<walletAddress>`, retryLimit 0. */
export interface SubmitDeploymentPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly requestedByUserId: UserId;
}
export interface ConfirmDeploymentPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly deploymentAttemptId: DeploymentAttemptId;
}
export interface SyncRegistryPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly deploymentAttemptId: DeploymentAttemptId;
}
export interface ReconcileDeploymentPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly deploymentAttemptId: DeploymentAttemptId;
}
/** C-024 — M3 reports a Local chain regression to M2 (PROPOSED). */
export interface CheckLocalResetPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly environmentId: EnvironmentId;
  readonly observedHead: BlockNumberString;
}
/** C-023 — M2 → M3 handoff (ADR-023 rule 9.2). */
export interface InitWatcherPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly registryEntryId: RegistryEntryId;
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly environmentId: EnvironmentId;
  readonly chainId: ChainId;
  readonly contractAddress: Address;
  readonly artifactId: ArtifactId;
  readonly deployBlockNumber: BlockNumberString;
}
export interface StartWatcherPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly watcherId: WatcherId;
  readonly cause: "user_resume" | "manual_add";
}
/** C-024 (and user Disconnect) — pause a watcher. Either `watcherId` (user) or `registryEntryId` (M2 supersession / reset). */
export interface StopWatcherPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly watcherId?: WatcherId;
  readonly registryEntryId?: RegistryEntryId;
  readonly reason: Exclude<WatcherPauseReason, "project_archived">;
}
export interface RecoverWatchersPayload extends JobEnvelope {
  readonly sweepAt: IsoUtcString;
}
export interface PauseWatchersForArchivePayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly archiveOperationId: Uuid;
}
export interface ResumeWatchersForRestorePayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly restoreOperationId: Uuid;
}
/** † PROPOSED (LATER-M3-007) — one-time historical re-scan for a single (re-)enabled event signature. */
export interface BackfillSubscriptionPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly watcherId: WatcherId;
  readonly eventSignature: string;
}
export interface DeliverNotificationPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly eventId: NotificationEventId;
  readonly type: NotificationType;
  readonly resource: ResourceRef;
  readonly hints: RecipientHints;
  readonly display: { readonly title: string; readonly body: string };
  readonly link: string;
  readonly data: NotificationDataByType[NotificationType];
}
export interface SendEmailPayload extends JobEnvelope {
  readonly emailKind: "invitation" | "password_reset" | "email_verification";
  /** invitation → InvitationId; password_reset / email_verification → UserId. */
  readonly subjectId: InvitationId | UserId;
  readonly requestId: Uuid;
}
export interface CleanupPayload extends JobEnvelope {
  readonly sweepAt: IsoUtcString;
}

/** Binding queue list (Jobs-and-Events.md §2). Name = `<module>.<verb-noun>`; dead letter = `<name>.dead`. */
export interface QueuePayloads {
  "m1.execute-run": ExecuteRunPayload;
  "m1.cancel-run": CancelRunPayload;
  "m1.cancel-runs-for-archive": CancelRunsForArchivePayload;
  "m1.sweep-orphan-containers": SweepOrphanContainersPayload;
  "m1.generate-wallet": GenerateWalletPayload;
  "m1.process-github-event": ProcessGitHubEventPayload;
  "m2.submit-deployment": SubmitDeploymentPayload;
  "m2.confirm-deployment": ConfirmDeploymentPayload;
  "m2.sync-registry": SyncRegistryPayload;
  "m2.reconcile-deployment": ReconcileDeploymentPayload;
  "m2.check-local-reset": CheckLocalResetPayload;
  "m3.init-watcher": InitWatcherPayload;
  "m3.start-watcher": StartWatcherPayload;
  "m3.stop-watcher": StopWatcherPayload;
  "m3.recover-watchers": RecoverWatchersPayload;
  "m3.pause-watchers-for-archive": PauseWatchersForArchivePayload;
  "m3.resume-watchers-for-restore": ResumeWatchersForRestorePayload;
  "m3.backfill-subscription": BackfillSubscriptionPayload;
  "m5.deliver-notification": DeliverNotificationPayload;
  "m5.send-email": SendEmailPayload;
  "m5.cleanup-idempotency-keys": CleanupPayload;
  "m5.cleanup-sessions": CleanupPayload;
}

// ---- Zod schemas -------------------------------------------------------------------------------

const envelope = {
  v: z.literal(1),
  correlationId,
  actor,
  orgId: uuidOf<OrganizationId>(),
  projectId: uuidOf<ProjectId>().optional(),
};
const inProject = { ...envelope, projectId: uuidOf<ProjectId>() };
const attempt = { ...inProject, deploymentAttemptId: uuidOf<DeploymentAttemptId>() };
const sweep = z.strictObject({ ...envelope, sweepAt: isoUtc });

/** Strict schema of the bare envelope (ADR-008 rule 13). */
export const jobEnvelope = z.strictObject(envelope);

const stopWatcher = z
  .strictObject({
    ...inProject,
    watcherId: uuidOf<WatcherId>().optional(),
    registryEntryId: uuidOf<RegistryEntryId>().optional(),
    reason: z.enum(["user", "superseded", "local_network_reset"]),
  })
  // ASSUMPTION: "Either watcherId or registryEntryId" (contracts.d.ts §8) means exactly one.
  .refine((p) => (p.watcherId === undefined) !== (p.registryEntryId === undefined), {
    message: "exactly one of watcherId or registryEntryId is required",
  });

const deliverNotification = z
  .strictObject({
    ...inProject,
    eventId: uuidOf<NotificationEventId>(),
    type: z.enum(NOTIFICATION_TYPE_VALUES),
    resource: z.strictObject({ type: z.enum(AUDIT_RESOURCE_TYPE_VALUES), id: z.string().min(1) }),
    hints: recipientHints,
    display: z.strictObject({ title: z.string().min(1), body: z.string() }),
    // ASSUMPTION: `link` is an in-app path built by links.ts (ADR-003 rule 8), so it starts with "/".
    link: z.string().startsWith("/"),
    data: z.union([
      NOTIFICATION_DATA_SCHEMAS["run.failed"],
      NOTIFICATION_DATA_SCHEMAS["run.awaiting_approval"],
      NOTIFICATION_DATA_SCHEMAS["run.approved"],
      NOTIFICATION_DATA_SCHEMAS["run.rejected"],
      NOTIFICATION_DATA_SCHEMAS["wallet.balance_low"],
      NOTIFICATION_DATA_SCHEMAS["deployment.confirmed"],
      NOTIFICATION_DATA_SCHEMAS["deployment.failed"],
      NOTIFICATION_DATA_SCHEMAS["alert.triggered"],
    ]),
  })
  .superRefine((p, ctx) => {
    // `data` must match the schema of its own `type`, not just any notification type.
    if (!NOTIFICATION_DATA_SCHEMAS[p.type].safeParse(p.data).success) {
      ctx.addIssue({
        code: "custom",
        path: ["data"],
        message: `data does not match type ${p.type}`,
      });
    }
  });

/** One strict schema per queue. Every handler parses its payload with this before any work. */
export const QUEUE_PAYLOAD_SCHEMAS = {
  "m1.execute-run": z.strictObject({ ...inProject, runId: uuidOf<RunId>() }),
  "m1.cancel-run": z.strictObject({
    ...inProject,
    runId: uuidOf<RunId>(),
    reason: z.enum(["user", "project_archived"]),
  }),
  "m1.cancel-runs-for-archive": z.strictObject({
    ...inProject,
    archiveOperationId: uuidOf<Uuid>(),
  }),
  "m1.sweep-orphan-containers": sweep,
  "m1.generate-wallet": z.strictObject({
    ...inProject,
    environmentId: uuidOf<EnvironmentId>(),
    // ASSUMPTION: a generation counter is a non-negative integer; the docs give `number` only.
    walletGeneration: z.number().int().nonnegative(),
    cause: z.enum(["environment_created", "key_replaced"]),
  }),
  "m1.process-github-event": z.strictObject({
    ...envelope,
    webhookDeliveryId: uuidOf<WebhookDeliveryId>(),
  }),
  "m2.submit-deployment": z.strictObject({ ...attempt, requestedByUserId: uuidOf<UserId>() }),
  "m2.confirm-deployment": z.strictObject(attempt),
  "m2.sync-registry": z.strictObject(attempt),
  "m2.reconcile-deployment": z.strictObject(attempt),
  "m2.check-local-reset": z.strictObject({
    ...inProject,
    environmentId: uuidOf<EnvironmentId>(),
    observedHead: blockNumberString,
  }),
  "m3.init-watcher": z.strictObject({
    ...attempt,
    registryEntryId: uuidOf<RegistryEntryId>(),
    environmentId: uuidOf<EnvironmentId>(),
    chainId,
    contractAddress: address,
    artifactId: uuidOf<ArtifactId>(),
    deployBlockNumber: blockNumberString,
  }),
  "m3.start-watcher": z.strictObject({
    ...inProject,
    watcherId: uuidOf<WatcherId>(),
    cause: z.enum(["user_resume", "manual_add"]),
  }),
  "m3.stop-watcher": stopWatcher,
  "m3.recover-watchers": sweep,
  "m3.pause-watchers-for-archive": z.strictObject({
    ...inProject,
    archiveOperationId: uuidOf<Uuid>(),
  }),
  "m3.resume-watchers-for-restore": z.strictObject({
    ...inProject,
    restoreOperationId: uuidOf<Uuid>(),
  }),
  "m3.backfill-subscription": z.strictObject({
    ...inProject,
    watcherId: uuidOf<WatcherId>(),
    eventSignature: z.string().min(3).max(2048),
  }),
  "m5.deliver-notification": deliverNotification,
  "m5.send-email": z.strictObject({
    ...envelope,
    emailKind: z.enum(["invitation", "password_reset", "email_verification"]),
    subjectId: uuidOf<InvitationId | UserId>(),
    requestId: uuidOf<Uuid>(),
  }),
  "m5.cleanup-idempotency-keys": sweep,
  "m5.cleanup-sessions": sweep,
} as const satisfies { readonly [Q in QueueName]: z.ZodType<QueuePayloads[Q], unknown> };
