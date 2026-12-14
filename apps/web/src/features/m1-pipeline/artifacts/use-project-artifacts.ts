"use client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ArtifactKind } from "@chainops/contracts";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  type ArtifactSummary,
  parseArtifactSummary,
  parseProjectArtifacts,
  type ProjectArtifacts,
} from "./project-artifacts";

export type ArtifactFilters = {
  readonly limit: number;
  readonly cursor: string | null;
  readonly kind: ArtifactKind | "";
  readonly runNumber: number | null;
  readonly search: string;
};

export function useProjectArtifacts(projectId: string, filters: ArtifactFilters) {
  return useQuery<ProjectArtifacts>({
    queryKey: ["m1", projectId, "artifacts", filters],
    // The previous page stays on screen while the next one or a new search loads.
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const { limit, cursor, kind, runNumber, search } = filters;
      const result = await api.GET("/api/v1/projects/{projectId}/artifacts", {
        params: {
          path: { projectId },
          query: {
            limit,
            ...(cursor === null ? {} : { cursor }),
            ...(kind === "" ? {} : { kind }),
            ...(runNumber === null ? {} : { runNumber }),
            ...(search === "" ? {} : { q: search }),
          },
        },
        signal,
      });
      if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
      return parseProjectArtifacts(result.data);
    },
  });
}

export function useArtifact(projectId: string, artifactId: string) {
  return useQuery<ArtifactSummary>({
    queryKey: ["m1", projectId, "artifact", artifactId],
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/artifacts/{artifactId}", {
        params: { path: { projectId, artifactId } },
        signal,
      });
      if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
      return parseArtifactSummary(result.data);
    },
  });
}
