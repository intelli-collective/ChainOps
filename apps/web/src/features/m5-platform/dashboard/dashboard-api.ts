// Browser call for the project dashboard through the typed client (ADR-003 r4).
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { parseDashboard, type Dashboard } from "./dashboard";

export async function fetchDashboard(projectId: string, signal?: AbortSignal): Promise<Dashboard> {
  const result = await api.GET("/api/v1/projects/{projectId}/dashboard", {
    params: { path: { projectId } },
    signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return parseDashboard(result.data);
}
