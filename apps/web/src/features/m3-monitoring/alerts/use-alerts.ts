"use client";
import { useMemo } from "react";
import { api } from "#api/client";
import { createPolledQuery } from "#polling/query";
import { usePolling } from "#polling/use-polling";
import { pollingIntervals } from "#polling/options";
import type { AlertDetail, AlertsPage, AlertState } from "./alerts";
export function useAlerts(
  orgSlug: string,
  projectId: string,
  cursor: string | null,
  limit: number,
  state: AlertState | "",
) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<AlertsPage>((headers, signal) =>
        api.GET("/api/v1/projects/{projectId}/alerts", {
          params: {
            path: { projectId },
            query: { limit, ...(cursor ? { cursor } : {}), ...(state ? { state } : {}) },
          },
          headers,
          signal,
        }),
      ),
    [projectId, cursor, limit, state],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "alerts", cursor, limit, state],
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => false,
  });
}
export function useAlert(orgSlug: string, projectId: string, alertId: string) {
  const queryFn = useMemo(
    () =>
      createPolledQuery<AlertDetail>((headers, signal) =>
        api.GET("/api/v1/projects/{projectId}/alerts/{alertId}", {
          params: { path: { projectId, alertId } },
          headers,
          signal,
        }),
      ),
    [projectId, alertId],
  );
  return usePolling({
    queryKey: ["m3", orgSlug, projectId, "alert", alertId],
    queryFn,
    interval: pollingIntervals.list,
    isTerminal: () => false,
  });
}
