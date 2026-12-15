// Pure rules for the notification bell and inbox (M5.7.F01, M5.7.F02, #146). No React, no network.
import type { NotificationType } from "@chainops/contracts";

/**
 * ASSUMPTION: these shapes mirror `NotificationListResponse` / `NotificationResponse` in
 * apps/api/src/modules/m5-platform/http/notifications.controller.ts. The generated api-client has
 * no response types for these routes, so the web parses them here. If the API shape changes the
 * parser throws `UnreadableNotificationsError` and the screen shows its error state instead of
 * rendering wrong data.
 */
export type NotificationItem = {
  readonly id: string;
  readonly organizationId: string;
  readonly projectId: string | null;
  readonly type: NotificationType;
  readonly title: string;
  readonly body: string;
  /** App-relative path built by the API with the contracts link builders. */
  readonly link: string;
  readonly createdAt: string;
  /** Null = unread. */
  readonly readAt: string | null;
};

export type NotificationList = {
  readonly items: readonly NotificationItem[];
  readonly nextCursor: string | null;
  /** All of the caller's unread rows, not only those in `items`. */
  readonly unreadCount: number;
};

export class UnreadableNotificationsError extends Error {
  constructor() {
    super("Unreadable notifications response");
    this.name = "UnreadableNotificationsError";
  }
}

// Kept in step with NOTIFICATION_TYPE_VALUES (packages/contracts, ADR-028 rule 7) by
// notifications.spec.mjs; a runtime import of the contracts barrel is not needed for a label map.
const ACTION_LABELS: Readonly<Record<NotificationType, string>> = {
  "run.failed": "View run",
  "run.awaiting_approval": "Review run",
  "run.approved": "View run",
  "run.rejected": "View run",
  "wallet.balance_low": "View environment",
  "deployment.confirmed": "View deployment",
  "deployment.failed": "View deployment",
  "alert.triggered": "View alert",
};
export const NOTIFICATION_TYPES = Object.keys(ACTION_LABELS) as readonly NotificationType[];

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isType(value: unknown): value is NotificationType {
  return typeof value === "string" && Object.hasOwn(ACTION_LABELS, value);
}

function parseItem(value: unknown): NotificationItem {
  if (
    !record(value) ||
    typeof value["id"] !== "string" ||
    typeof value["organizationId"] !== "string" ||
    !(value["projectId"] === null || typeof value["projectId"] === "string") ||
    !isType(value["type"]) ||
    typeof value["title"] !== "string" ||
    typeof value["body"] !== "string" ||
    typeof value["link"] !== "string" ||
    typeof value["createdAt"] !== "string" ||
    !(value["readAt"] === null || typeof value["readAt"] === "string")
  ) {
    throw new UnreadableNotificationsError();
  }
  return {
    id: value["id"],
    organizationId: value["organizationId"],
    projectId: value["projectId"],
    type: value["type"],
    title: value["title"],
    body: value["body"],
    link: value["link"],
    createdAt: value["createdAt"],
    readAt: value["readAt"],
  };
}

export function parseNotificationList(value: unknown): NotificationList {
  if (
    !record(value) ||
    !Array.isArray(value["items"]) ||
    !(value["nextCursor"] === null || typeof value["nextCursor"] === "string") ||
    typeof value["unreadCount"] !== "number" ||
    !Number.isInteger(value["unreadCount"]) ||
    value["unreadCount"] < 0
  ) {
    throw new UnreadableNotificationsError();
  }
  return {
    items: value["items"].map(parseItem),
    nextCursor: value["nextCursor"],
    unreadCount: value["unreadCount"],
  };
}

export const isUnread = (item: NotificationItem): boolean => item.readAt === null;

/** The bell badge: nothing at zero, "99+" above that so it stays small. */
export function badgeText(unreadCount: number): string | null {
  if (unreadCount <= 0) return null;
  return unreadCount > 99 ? "99+" : String(unreadCount);
}

/** The link text on a row, by notification type (Figma 6290:40484: "Review run →"). */
export function actionLabel(type: NotificationType): string {
  return ACTION_LABELS[type];
}

/**
 * Only an app-relative path is followed. The API builds `link` from the contracts builders, but a
 * stored value is data: an absolute, protocol-relative or backslash URL must never be navigated to.
 */
export function safeLink(link: string): string | null {
  if (!link.startsWith("/") || link.startsWith("//") || link.includes("\\")) return null;
  for (let i = 0; i < link.length; i += 1) if (link.charCodeAt(i) <= 0x1f) return null;
  return link;
}

/** Marks one row read in a cached list, so the count drops before the next poll. */
export function withRead(list: NotificationList, id: string, readAt: string): NotificationList {
  const target = list.items.find((item) => item.id === id);
  if (!target || !isUnread(target)) return list;
  return {
    items: list.items.map((item) => (item.id === id ? { ...item, readAt } : item)),
    nextCursor: list.nextCursor,
    unreadCount: Math.max(0, list.unreadCount - 1),
  };
}

/** Fixed UTC format of the inbox rows ("Oct 26, 14:20 UTC", Figma 6290:40484). */
export function formatInboxTime(createdAt: string): string {
  const time = Date.parse(createdAt);
  if (!Number.isFinite(time)) return "";
  const date = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(time);
  const clock = new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(time);
  return `${date}, ${clock} UTC`;
}
