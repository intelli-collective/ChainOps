"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { pollingIntervals } from "#polling/options";
import { usePolling } from "#polling/use-polling";
import { fetchNotifications, markNotificationRead } from "./notifications-api";
import { withRead, type NotificationList } from "./notifications";

// The bell and the inbox read the same key, so one poll feeds both and a mark-read shows in both.
export const notificationKeys = {
  list: ["m5", "notifications", "list"] as const,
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

export function useMarkNotificationRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: markNotificationRead,
    // A poll already in flight would return the old count and undo the update below.
    onMutate: () => client.cancelQueries({ queryKey: notificationKeys.list }),
    onSuccess: (_data, id) => {
      // Drop the count now; the next poll confirms it against the server.
      client.setQueryData<NotificationList>(notificationKeys.list, (current) =>
        current ? withRead(current, id, new Date().toISOString()) : current,
      );
    },
    // A 404 means the row is gone or not ours; either way the server list is the truth.
    onError: () => client.invalidateQueries({ queryKey: notificationKeys.list }),
  });
}
