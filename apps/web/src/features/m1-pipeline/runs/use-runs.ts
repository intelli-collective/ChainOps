"use client";
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { StageName, StageStatus } from "@chainops/contracts";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { createPolledQuery } from "#polling/query";
import { usePolling } from "#polling/use-polling";
import { pollingIntervals } from "#polling/options";
import {
  parseRunsPage,
  parseRunDetail,
  parseStageLog,
  isRunTerminal,
  type RunDetail,
} from "./runs";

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

/** Cancels a Queued or Running run (#241). Updates the cached detail with the server's answer. */
export function useCancelRun(orgSlug: string, projectId: string, runNumber: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const result = await api.POST("/api/v1/projects/{projectId}/runs/{runNumber}/cancel", {
        params: { path: { projectId, runNumber } },
      });
      if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
      return parseRunDetail(result.data);
    },
    onSuccess: (run: RunDetail) => {
      queryClient.setQueryData(runKeys.detail(orgSlug, projectId, runNumber), run);
    },
  });
}

/**
 * One stage's stored log. It is written when the stage finishes and never changes afterwards, so
 * it is read once per stage status and not polled: a log can be several megabytes.
 */
export function useStageLog(
  projectId: string,
  runNumber: number,
  stage: StageName,
  status: StageStatus,
) {
  return useQuery({
    queryKey: ["m1", projectId, "run", runNumber, "log", stage, status],
    enabled: status === "passed" || status === "failed" || status === "cancelled",
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/runs/{runNumber}/log", {
        params: { path: { projectId, runNumber }, query: { stage } },
        signal,
      });
      if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
      return parseStageLog(result.data);
    },
  });
}
