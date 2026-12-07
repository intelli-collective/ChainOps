// GET /api/v1/notifications and POST /api/v1/notifications/{id}/read (M5.7.F02, FR-M5-076,
// FR-M5-078, #146). The recipient is always the session user (BE-20); no user ID comes from the
// client. Bulk mark-read, filters and paging are T-M5-041.
import { Controller, Get, HttpCode, Param, Post, Query } from "@nestjs/common";
import type { NotificationType } from "@chainops/contracts";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { NotificationInboxService } from "../application/notification-inbox.service.js";
import type { AuthenticatedSession } from "../application/session.service.js";
import type { InboxRow } from "../infra/notifications.repository.js";
import { type ListNotificationsQuery, listNotificationsQuery } from "./notifications.schema.js";
import { CurrentSession } from "./session.guard.js";

/** ASSUMPTION: response shapes are M5-internal until the web ticket needs them in contracts. */
export interface NotificationResponse {
  readonly id: string;
  readonly organizationId: string;
  readonly projectId: string | null;
  readonly type: NotificationType;
  readonly resourceType: InboxRow["resourceType"];
  readonly resourceId: string;
  readonly title: string;
  readonly body: string;
  /** App-relative path from the contracts link builders; access is checked again on open. */
  readonly link: string;
  readonly createdAt: string;
  /** Null = unread. */
  readonly readAt: string | null;
}

export interface NotificationListResponse {
  readonly items: ReadonlyArray<NotificationResponse>;
  /** API-15 shape. ASSUMPTION: always null until T-M5-041 adds cursor paging. */
  readonly nextCursor: string | null;
  /** All of the caller's unread rows, not only those in `items` (the bell count). */
  readonly unreadCount: number;
}

const toNotification = (row: InboxRow): NotificationResponse => ({
  id: row.id,
  organizationId: row.organizationId,
  projectId: row.projectId,
  type: row.type,
  resourceType: row.resourceType,
  resourceId: row.resourceId,
  title: row.title,
  body: row.body,
  link: row.link,
  createdAt: row.createdAt.toISOString(),
  readAt: row.readAt?.toISOString() ?? null,
});

@Controller("notifications")
export class NotificationsController {
  constructor(private readonly inbox: NotificationInboxService) {}

  /**
   * The caller's newest notifications and unread count. The bell polls it every 30 s
   * (ADR-003 rule 9). ASSUMPTION: no ETag/304 yet; the platform has no ETag support (OPEN).
   */
  @Requires("account.self")
  @Get()
  async list(
    @CurrentSession() session: AuthenticatedSession,
    @Query({ schema: listNotificationsQuery }) query: ListNotificationsQuery,
  ): Promise<NotificationListResponse> {
    const page = await this.inbox.list(session.userId, query.limit);
    return {
      items: page.items.map(toNotification),
      nextCursor: null,
      unreadCount: page.unreadCount,
    };
  }

  /** 204; calling it again changes nothing. Not in the API-18 Idempotency-Key list. */
  @Requires("account.self")
  @Post(":id/read")
  @HttpCode(204)
  async markRead(
    @CurrentSession() session: AuthenticatedSession,
    @Param("id") id: string,
  ): Promise<void> {
    const result = await this.inbox.markRead(session.userId, id);
    if (!result.ok) throw toProblem(result.error);
  }
}
