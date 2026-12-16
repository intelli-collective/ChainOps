import type { ProjectId, RegistryEntryId } from "@chainops/contracts";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  parseRegistryEntryDetail,
  parseRegistryPage,
  type RegistryEntryDetail,
  type RegistryPage,
} from "./registry";

export async function fetchRegistryPage(
  projectId: ProjectId,
  cursor: string | null,
  signal: AbortSignal,
): Promise<RegistryPage> {
  const result = await api.GET("/api/v1/projects/{projectId}/registry", {
    params: {
      path: { projectId },
      ...(cursor ? { query: { cursor } } : {}),
    },
    signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return parseRegistryPage(result.data);
}

export async function fetchRegistryEntry(
  projectId: ProjectId,
  entryId: RegistryEntryId,
  signal: AbortSignal,
): Promise<RegistryEntryDetail> {
  const result = await api.GET("/api/v1/projects/{projectId}/registry/{entryId}", {
    params: { path: { projectId, entryId } },
    signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return parseRegistryEntryDetail(result.data);
}
