// Browser calls for M5.7.F01/F02 through the typed client (ADR-003 r4). The response is parsed in
// notifications.ts because the generated client has no response types for these routes.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { createPolledQuery } from "#polling/query";
import { parseNotificationList, type NotificationList } from "./notifications";

/**
 * One stable callback for the one list resource (lib/api README). The API sends no ETag yet
 * (OPEN in notifications.controller.ts), so every poll is a full 200 until it does.
 */
const readList = createPolledQuery<unknown>((headers, signal) =>
  api.GET("/api/v1/notifications", { headers, signal }),
);

export async function fetchNotifications(context: {
  readonly signal: AbortSignal;
}): Promise<NotificationList> {
  return parseNotificationList(await readList(context));
}

export async function fetchInboxNotifications(
  context: { readonly signal: AbortSignal },
  options: { readonly unreadOnly?: boolean; readonly cursor?: string | null } = {},
): Promise<NotificationList> {
  const query: { unreadOnly?: "true"; cursor?: string } = {};
  if (options.unreadOnly) query.unreadOnly = "true";
  if (options.cursor) query.cursor = options.cursor;
  const result = await api.GET("/api/v1/notifications", {
    ...(Object.keys(query).length > 0 ? { params: { query } } : {}),
    signal: context.signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return parseNotificationList(result.data);
}

/** 204 on success. An unknown, malformed or someone else's id is the same 404 (API-23). */
export async function markNotificationRead(id: string): Promise<void> {
  const result = await api.POST("/api/v1/notifications/{id}/read", {
    params: { path: { id } },
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
}

export async function markAllNotificationsRead(): Promise<void> {
  const result = await api.POST("/api/v1/notifications/read-all");
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
}
