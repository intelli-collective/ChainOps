"use client";

import type { ArtifactId, ProjectId, RunId } from "@chainops/contracts";
import { useInfiniteQuery, useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { isEligibilityCandidate, type CandidateRun, type RunEligibility } from "./wizard";
import {
  type PreflightInput,
  fetchConstructorInfo,
  fetchDeploymentOptions,
  fetchProjectRuns,
  fetchRunEligibility,
  requestDeployment,
  runPreflight,
} from "./wizard-api";

export const deployWizardKeys = {
  runs: (projectId: ProjectId) => ["m2", "wizard", projectId, "runs"] as const,
  eligibility: (projectId: ProjectId, runIds: ReadonlyArray<RunId>) =>
    ["m2", "wizard", projectId, "eligibility", ...runIds] as const,
  options: (projectId: ProjectId, runId: RunId) =>
    ["m2", "wizard", projectId, "options", runId] as const,
  constructorInfo: (projectId: ProjectId, artifactId: ArtifactId) =>
    ["m2", "wizard", projectId, "constructor", artifactId] as const,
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

export function useConstructorInfo(projectId: ProjectId, artifactId: ArtifactId | null) {
  return useQuery({
    queryKey: deployWizardKeys.constructorInfo(projectId, artifactId ?? ("" as ArtifactId)),
    queryFn: ({ signal }) => fetchConstructorInfo(projectId, artifactId!, signal),
    enabled: artifactId !== null,
  });
}

/** The estimate is a read, but it is sent as a POST because the arguments can be long. */
export function usePreflight(projectId: ProjectId) {
  return useMutation({
    mutationFn: (input: PreflightInput) => runPreflight(projectId, input),
  });
}

/** One attempt per review: the key is made when Review opens and reused by every retry. */
export function useRequestDeployment(projectId: ProjectId) {
  return useMutation({
    mutationFn: ({ input, key }: { readonly input: PreflightInput; readonly key: string }) =>
      requestDeployment(projectId, input, key),
  });
}
