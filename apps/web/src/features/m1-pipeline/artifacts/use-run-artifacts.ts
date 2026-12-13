"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { parseRunArtifacts, type RunArtifacts } from "./artifacts";

export const artifactKeys = {
  run: (projectId: string, runNumber: number) =>
    ["m1", projectId, "run", runNumber, "artifacts"] as const,
};

export function useRunArtifacts(projectId: string, runNumber: number) {
  return useQuery<RunArtifacts>({
    queryKey: artifactKeys.run(projectId, runNumber),
    enabled: Number.isSafeInteger(runNumber) && runNumber > 0,
    // Artifacts are immutable, but the integrity flag is a fresh file check: look again on focus.
    queryFn: async ({ signal }) => {
      const result = await api.GET("/api/v1/projects/{projectId}/runs/{runNumber}/artifacts", {
        params: { path: { projectId, runNumber } },
        signal,
      });
      if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
      return parseRunArtifacts(result.data);
    },
  });
}
