// C-005 notification service (ADR-028 rules 5-7). `publishInTx` runs inside the producer's
// business transaction and only enqueues `m5.deliver-notification`; `deliver` is the job's logic:
// it re-authorizes the job, reads the project's CURRENT members, applies the recipient rule for
// the type and inserts one row per recipient. Rows are never written from the producer's call.
import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  type JobId,
  m1,
  type m5,
  type NotificationType,
  type ProjectScope,
  type Tx as ContractTx,
} from "@chainops/contracts";
import type { DeliverNotificationPayload } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import {
  NonRetryableJobError,
  ValidationFailedError,
} from "../../../platform/errors/platform.error.js";
import { resolveRecipients } from "../domain/notification-recipients.js";
import { NotificationsRepository } from "../infra/notifications.repository.js";
import { ProjectsRepository } from "../infra/projects.repository.js";
import { PermissionService } from "./permission.service.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class NotificationService {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    private readonly permissions: PermissionService,
    private readonly database: DatabaseService,
    private readonly projects: ProjectsRepository,
    private readonly notifications: NotificationsRepository,
  ) {}

  /** Enqueues delivery in the caller's transaction; one job per `eventId` (singletonKey). */
  publishInTx<T extends NotificationType>(
    tx: ContractTx,
    ctx: CallContext,
    input: m5.NotificationPublishInput<T>,
  ): Promise<JobId> {
    // A producer can publish only into its own tenant; `ctx` comes from the session or job (BE-20).
    // ASSUMPTION: a ctx without a projectId (organization scope) may publish into any project of
    // its organization; if that is wrong, require ctx.projectId here.
    if (
      ctx.organizationId !== input.organizationId ||
      (ctx.projectId !== undefined && ctx.projectId !== input.projectId)
    ) {
      throw new ValidationFailedError([
        {
          path: "organizationId",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "notification scope does not match the call context",
        },
      ]);
    }
    const payload: DeliverNotificationPayload = {
      v: 1,
      correlationId: ctx.correlationId,
      actor: { kind: "system", component: "m5.notification-delivery" },
      orgId: input.organizationId,
      projectId: input.projectId,
      eventId: input.eventId,
      type: input.type,
      resource: input.resource,
      hints: input.hints,
      display: input.display,
      link: input.link,
      data: input.data,
    };
    return this.queue.sendInTx(tx, "m5.deliver-notification", payload, {
      singletonKey: input.eventId,
    });
  }

  /** The `m5.deliver-notification` handler body. Returns how many new inbox rows it wrote. */
  async deliver(payload: DeliverNotificationPayload): Promise<number> {
    // JOB-10: re-authorize first. The system action is allowed only for M5's delivery component.
    await this.permissions.forJob(payload, "system.notification.deliver");
    // ASSUMPTION: every producer's resource ID is a UUID (the column is uuid). A producer that
    // is not must change the column or the type; retrying cannot fix it.
    if (!UUID.test(payload.resource.id)) {
      throw new NonRetryableJobError(
        "PLATFORM_VALIDATION_FAILED",
        "notification resource id is not a UUID",
      );
    }
    const scope: ProjectScope = { organizationId: payload.orgId, projectId: payload.projectId };
    return this.database.withTransaction(async (tx) => {
      const project = await this.projects.findInTx(tx, scope);
      // A deleted project, or an ID that is not in this organization, has nobody to notify.
      if (!project) return 0;
      const members = await this.projects.listMembersInTx(tx, scope);
      const recipients = resolveRecipients(payload.type, payload.hints, {
        projectManagerIds: members.filter((m) => m.role === "pm").map((m) => m.userId),
        developerIds: members.filter((m) => m.role === "developer").map((m) => m.userId),
        approverDeveloperIds: await this.projects.listRunApproverIdsInTx(tx, scope),
        allowSelfApproval: project.allowSelfApproval,
      });
      return this.notifications.insertManyInTx(
        tx,
        recipients.map((recipientUserId) => ({
          recipientUserId,
          organizationId: payload.orgId,
          projectId: payload.projectId,
          type: payload.type,
          resourceType: payload.resource.type,
          resourceId: payload.resource.id,
          title: payload.display.title,
          body: payload.display.body,
          link: payload.link,
          sourceEventId: payload.eventId,
        })),
      );
    });
  }
}
