"use client";
import { useMemo } from "react";
import { api } from "#api/client";
import { createPolledQuery } from "#polling/query";
import { usePolling } from "#polling/use-polling";
import { pollingIntervals } from "#polling/options";
import type { EventDetail, EventsPage } from "./events";
export function useEvents(
  orgSlug: string,
  projectId: string,
  cursor: string | null,
  limit: number,
  live: boolean,
) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<EventsPage>((headers, signal) =>
        api.GET("/api/v1/projects/{projectId}/events", {
          params: { path: { projectId }, query: { limit, ...(cursor ? { cursor } : {}) } },
          headers,
          signal,
        }),
      ),
    [projectId, cursor, limit],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "events", cursor, limit],
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => !live,
  });
}
export function useEvent(orgSlug: string, projectId: string, eventId: string) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<EventDetail>((headers, signal) =>
        api.GET("/api/v1/projects/{projectId}/events/{eventId}", {
          params: { path: { projectId, eventId } },
          headers,
          signal,
        }),
      ),
    [projectId, eventId],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "event", eventId],
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => false,
  });
}
