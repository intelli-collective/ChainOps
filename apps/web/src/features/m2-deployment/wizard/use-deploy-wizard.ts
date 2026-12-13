"use client";

import type { ProjectId, RunId } from "@chainops/contracts";
import { useQuery } from "@tanstack/react-query";
import { fetchDeploymentOptions, fetchProjectRuns, fetchRunEligibility } from "./wizard-api";

export const deployWizardKeys = {
  runs: (projectId: ProjectId) => ["m2", "wizard", projectId, "runs"] as const,
  eligibility: (projectId: ProjectId, runIds: ReadonlyArray<RunId>) =>
    ["m2", "wizard", projectId, "eligibility", ...runIds] as const,
  options: (projectId: ProjectId, runId: RunId) =>
    ["m2", "wizard", projectId, "options", runId] as const,
};

export function useProjectRuns(projectId: ProjectId) {
  return useQuery({
    queryKey: deployWizardKeys.runs(projectId),
    queryFn: ({ signal }) => fetchProjectRuns(projectId, signal),
  });
}

export function useRunEligibility(projectId: ProjectId, runIds: ReadonlyArray<RunId>) {
  return useQuery({
    queryKey: deployWizardKeys.eligibility(projectId, runIds),
    queryFn: ({ signal }) => fetchRunEligibility(projectId, runIds, signal),
    enabled: runIds.length > 0,
  });
}

export function useDeploymentOptions(projectId: ProjectId, runId: RunId | null) {
  return useQuery({
    queryKey: deployWizardKeys.options(projectId, runId ?? ("" as RunId)),
    queryFn: ({ signal }) => fetchDeploymentOptions(projectId, runId!, signal),
    enabled: runId !== null,
  });
}
