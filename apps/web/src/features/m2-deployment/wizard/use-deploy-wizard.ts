"use client";

import type { ProjectId, RunId } from "@chainops/contracts";
import { useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";
import { isEligibilityCandidate, type CandidateRun, type RunEligibility } from "./wizard";
import { fetchDeploymentOptions, fetchProjectRuns, fetchRunEligibility } from "./wizard-api";

export const deployWizardKeys = {
  runs: (projectId: ProjectId) => ["m2", "wizard", projectId, "runs"] as const,
  eligibility: (projectId: ProjectId, runIds: ReadonlyArray<RunId>) =>
    ["m2", "wizard", projectId, "eligibility", ...runIds] as const,
  options: (projectId: ProjectId, runId: RunId) =>
    ["m2", "wizard", projectId, "options", runId] as const,
};

export function useProjectRuns(projectId: ProjectId) {
  return useInfiniteQuery({
    queryKey: deployWizardKeys.runs(projectId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => fetchProjectRuns(projectId, pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

export function useRunEligibilityByPage(
  projectId: ProjectId,
  pages: ReadonlyArray<{ readonly items: ReadonlyArray<CandidateRun> }>,
) {
  const pageCandidateIds = pages.map((page) =>
    page.items.filter(isEligibilityCandidate).map((r) => r.runId),
  );

  const queries = useQueries({
    queries: pageCandidateIds.map((runIds) => ({
      queryKey: deployWizardKeys.eligibility(projectId, runIds),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchRunEligibility(projectId, runIds, signal),
      enabled: runIds.length > 0,
    })),
  });

  const map = new Map<RunId, RunEligibility>();
  let error: unknown = null;
  for (const q of queries) {
    if (!error && q.error) error = q.error;
    for (const item of q.data ?? []) {
      map.set(item.runId, item);
    }
  }

  return { eligibilityMap: map, error };
}

export function useDeploymentOptions(projectId: ProjectId, runId: RunId | null) {
  return useQuery({
    queryKey: deployWizardKeys.options(projectId, runId ?? ("" as RunId)),
    queryFn: ({ signal }) => fetchDeploymentOptions(projectId, runId!, signal),
    enabled: runId !== null,
  });
}
