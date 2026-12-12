"use client";
import { useMemo } from "react";
import { api } from "#api/client";
import { createPolledQuery } from "#polling/query";
import { usePolling } from "#polling/use-polling";
import { pollingIntervals } from "#polling/options";
import { parseRunsPage, parseRunDetail, isRunTerminal } from "./runs";

export const runKeys = {
  list: (orgSlug: string, projectId: string, cursor: string | null, limit: number) =>
    ["m1", orgSlug, projectId, "runs", cursor, limit] as const,
  detail: (orgSlug: string, projectId: string, runNumber: number) =>
    ["m1", orgSlug, projectId, "run", runNumber] as const,
};

export function useRuns(orgSlug: string, projectId: string, cursor: string | null, limit: number) {
  const queryFn = useMemo(
    () =>
      createPolledQuery(async (headers, signal) => {
        const result = await api.GET("/api/v1/projects/{projectId}/runs", {
          params: { path: { projectId }, query: { limit, ...(cursor === null ? {} : { cursor }) } },
          headers,
          signal,
        });
        return {
          ...result,
          data:
            result.response.ok && result.response.status !== 304
              ? parseRunsPage(result.data)
              : undefined,
        };
      }),
    [orgSlug, projectId, cursor, limit],
  );
  return usePolling({
    queryKey: runKeys.list(orgSlug, projectId, cursor, limit),
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => false,
  });
}

export function useRun(orgSlug: string, projectId: string, runNumber: number) {
  const queryFn = useMemo(
    () =>
      createPolledQuery(async (headers, signal) => {
        const result = await api.GET("/api/v1/projects/{projectId}/runs/{runNumber}", {
          params: { path: { projectId, runNumber } },
          headers,
          signal,
        });
        return {
          ...result,
          data:
            result.response.ok && result.response.status !== 304
              ? parseRunDetail(result.data)
              : undefined,
        };
      }),
    [orgSlug, projectId, runNumber],
  );
  return usePolling({
    queryKey: runKeys.detail(orgSlug, projectId, runNumber),
    queryFn,
    interval: pollingIntervals.run,
    isTerminal: isRunTerminal,
    enabled: Number.isSafeInteger(runNumber) && runNumber > 0,
  });
}
