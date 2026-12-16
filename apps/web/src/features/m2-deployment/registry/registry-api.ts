import type { ProjectId, RegistryEntryId } from "@chainops/contracts";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  parseRegistryEntryDetail,
  parseRegistryList,
  type RegistryEntryDetail,
  type RegistryListItem,
} from "./registry";

export async function fetchRegistryList(
  projectId: ProjectId,
  signal: AbortSignal,
): Promise<ReadonlyArray<RegistryListItem>> {
  const result = await api.GET("/api/v1/projects/{projectId}/registry", {
    params: { path: { projectId } },
    signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return parseRegistryList(result.data);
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
