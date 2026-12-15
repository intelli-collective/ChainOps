"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { pollingIntervals } from "#polling/options";
import { usePolling } from "#polling/use-polling";
import {
  fetchInboxNotifications,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notifications-api";
import { withRead, type NotificationList } from "./notifications";

// The bell and the inbox share the ["m5", "notifications"] prefix so mark-read / mark-all-read
// updates both.
export const notificationKeys = {
  all: ["m5", "notifications"] as const,
  list: ["m5", "notifications", "list"] as const,
  inbox: (options: { readonly unreadOnly: boolean; readonly cursor: string | null }) =>
    !options.unreadOnly && options.cursor === null
      ? notificationKeys.list
      : (["m5", "notifications", "inbox", options] as const),
};

/** Polled every 30 s while the tab is visible (ADR-003 rule 9). The list never ends. */
export function useNotifications() {
  return usePolling({
    queryKey: notificationKeys.list,
    queryFn: fetchNotifications,
    interval: pollingIntervals.notifications,
    isTerminal: () => false,
  });
}

export function useInboxNotifications(options: {
  readonly unreadOnly: boolean;
  readonly cursor: string | null;
}) {
  return usePolling({
    queryKey: notificationKeys.inbox(options),
    queryFn: (context) =>
      !options.unreadOnly && options.cursor === null
        ? fetchNotifications(context)
        : fetchInboxNotifications(context, options),
    interval: pollingIntervals.notifications,
    isTerminal: () => false,
  });
}

export function useMarkNotificationRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    // A poll already in flight would return the old count and undo the update below.
    onMutate: () => client.cancelQueries({ queryKey: notificationKeys.all }),
    onSuccess: (_data, id) => {
      // Drop the count now; the next poll confirms it against the server.
      const readAt = new Date().toISOString();
      client.setQueriesData<NotificationList>({ queryKey: notificationKeys.all }, (current) =>
        current ? withRead(current, id, readAt) : current,
      );
    },
    // A 404 means the row is gone or not ours; either way the server list is the truth.
    onError: () => client.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllNotificationsRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsRead,
    onMutate: () => client.cancelQueries({ queryKey: notificationKeys.all }),
    onSuccess: () => client.invalidateQueries({ queryKey: notificationKeys.all }),
    onError: () => client.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
