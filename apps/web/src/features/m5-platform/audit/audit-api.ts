// Browser call for the project audit log through the typed client (ADR-003 r4).
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { parseAuditPage, type AuditPage } from "./audit";

export const pageSize = 25;

export async function fetchAuditPage(
  projectId: string,
  cursor: string | undefined,
  signal?: AbortSignal,
): Promise<AuditPage> {
  const result = await api.GET("/api/v1/projects/{projectId}/audit", {
    params: { path: { projectId }, query: { limit: pageSize, ...(cursor ? { cursor } : {}) } },
    signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return parseAuditPage(result.data);
}
