// C-005 facade (contracts.d.ts §7, DI token NOTIFICATION_SERVICE). No logic here (Repository-
// Structure §public rule 1): every call goes to the application NotificationService.
import { Injectable } from "@nestjs/common";
import type { CallContext, JobId, m5, NotificationType, Tx } from "@chainops/contracts";
import { NotificationService } from "../application/notification.service.js";

@Injectable()
export class NotificationFacade implements m5.NotificationService {
  constructor(private readonly notifications: NotificationService) {}

  publishInTx<T extends NotificationType>(
    tx: Tx,
    ctx: CallContext,
    input: m5.NotificationPublishInput<T>,
  ): Promise<JobId> {
    return this.notifications.publishInTx(tx, ctx, input);
  }
}
