"use client";
import { useMemo } from "react";
import { api } from "#api/client";
import { createPolledQuery } from "#polling/query";
import { usePolling } from "#polling/use-polling";
import { pollingIntervals } from "#polling/options";
import type { OverviewSummary } from "./overview";
export function useOverview(
  orgSlug: string,
  projectId: string,
  chainId: string | null,
  live: boolean,
) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<OverviewSummary>((headers, signal) =>
        api.GET("/api/v1/projects/{projectId}/overview", {
          params: { path: { projectId }, query: chainId ? { chainId } : {} },
          headers,
          signal,
        }),
      ),
    [projectId, chainId],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "overview", chainId],
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => !live,
  });
}
