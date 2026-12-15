"use client";

import { useMemo } from "react";
import { pollingIntervals } from "#polling/options";
import { usePolling } from "#polling/use-polling";
import {
  isFinal,
  type DeploymentDetail,
  type DeploymentFilters,
  type DeploymentPage,
} from "./deployments";
import { deploymentReader, fetchDeployments } from "./deployments-api";

export const deploymentKeys = {
  list: (projectId: string, cursor: string | undefined, filters: DeploymentFilters) =>
    [
      "m2",
      "deployments",
      projectId,
      "list",
      filters.status ?? null,
      filters.network ?? null,
      filters.sort,
      cursor ?? null,
    ] as const,
  detail: (projectId: string, deploymentId: string) =>
    ["m2", "deployments", projectId, "detail", deploymentId] as const,
};

/** The list keeps polling while visible: a new attempt can appear at any time. */
export function useDeployments(
  projectId: string,
  cursor: string | undefined,
  filters: DeploymentFilters,
) {
  return usePolling<DeploymentPage>({
    queryKey: deploymentKeys.list(projectId, cursor, filters),
    queryFn: ({ signal }) => fetchDeployments(projectId, cursor, filters, signal),
    isTerminal: () => false,
  });
}

export function useDeployment(projectId: string, deploymentId: string) {
  const queryFn = useMemo(
    () => deploymentReader(projectId, deploymentId),
    [projectId, deploymentId],
  );
  return usePolling<DeploymentDetail>({
    queryKey: deploymentKeys.detail(projectId, deploymentId),
    queryFn,
    interval: pollingIntervals.run,
    isTerminal: isFinal,
  });
}
