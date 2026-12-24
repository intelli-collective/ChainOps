"use client";

import { usePolling } from "#polling/use-polling";
import type { Dashboard } from "./dashboard";
import { fetchDashboard } from "./dashboard-api";

export const dashboardKeys = {
  project: (projectId: string) => ["m5", "dashboard", projectId] as const,
};

/** Runs start, change and finish while the page is open, so it keeps polling while visible. */
export function useDashboard(projectId: string) {
  return usePolling<Dashboard>({
    queryKey: dashboardKeys.project(projectId),
    queryFn: ({ signal }) => fetchDashboard(projectId, signal),
    isTerminal: () => false,
  });
}
