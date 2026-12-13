"use client";
import { useMemo } from "react";
import { api } from "#api/client";
import { createPolledQuery } from "#polling/query";
import { usePolling } from "#polling/use-polling";
import { pollingIntervals } from "#polling/options";
import type { WatcherDetail, WatchersPage } from "./watchers";

export function useWatchers(
  orgSlug: string,
  projectId: string,
  cursor: string | null,
  limit: number,
) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<WatchersPage>(async (headers, signal) => {
        const result = await api.GET("/api/v1/projects/{projectId}/watchers", {
          params: { path: { projectId }, query: { limit, ...(cursor ? { cursor } : {}) } },
          headers,
          signal,
        });
        return result;
      }),
    [projectId, cursor, limit],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "watchers", cursor, limit],
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => false,
  });
}
export function useWatcher(orgSlug: string, projectId: string, watcherId: string) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<WatcherDetail>(async (headers, signal) => {
        return api.GET("/api/v1/projects/{projectId}/watchers/{watcherId}", {
          params: { path: { projectId, watcherId } },
          headers,
          signal,
        });
      }),
    [projectId, watcherId],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "watcher", watcherId],
    queryFn,
    interval: pollingIntervals.run,
    isTerminal: () => false,
  });
}
