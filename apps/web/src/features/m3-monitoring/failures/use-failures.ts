"use client";
import { useMemo } from "react";
import { api } from "#api/client";
import { createPolledQuery } from "#polling/query";
import { usePolling } from "#polling/use-polling";
import { pollingIntervals } from "#polling/options";
import type { FailureDetail, FailuresPage } from "./failures";

export function useFailures(
  orgSlug: string,
  projectId: string,
  cursor: string | null,
  limit: number,
) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<FailuresPage>((headers, signal) =>
        api.GET("/api/v1/projects/{projectId}/failures", {
          params: { path: { projectId }, query: { limit, ...(cursor ? { cursor } : {}) } },
          headers,
          signal,
        }),
      ),
    [projectId, cursor, limit],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "failures", cursor, limit],
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => false,
  });
}
export function useFailure(orgSlug: string, projectId: string, failureId: string) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<FailureDetail>((headers, signal) =>
        api.GET("/api/v1/projects/{projectId}/failures/{failureId}", {
          params: { path: { projectId, failureId } },
          headers,
          signal,
        }),
      ),
    [projectId, failureId],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "failure", failureId],
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => false,
  });
}
