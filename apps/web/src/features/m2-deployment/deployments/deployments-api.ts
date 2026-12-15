// Browser calls for the deployment reads through the typed client (ADR-003 r4).
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { createPolledQuery } from "#polling/query";
import {
  parseDetail,
  parsePage,
  type DeploymentDetail,
  type DeploymentFilters,
  type DeploymentPage,
} from "./deployments";

export const pageSize = 15;

export async function fetchDeployments(
  projectId: string,
  cursor: string | undefined,
  filters: DeploymentFilters,
  signal?: AbortSignal,
): Promise<DeploymentPage> {
  const result = await api.GET("/api/v1/projects/{projectId}/deployments", {
    params: {
      path: { projectId },
      query: {
        limit: pageSize,
        sort: filters.sort,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.network ? { network: filters.network } : {}),
        ...(cursor ? { cursor } : {}),
      },
    },
    signal,
  });
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return parsePage(result.data);
}

/** One reader per deployment, so each keeps its own ETag with its own data. */
export function deploymentReader(projectId: string, deploymentId: string) {
  const read = createPolledQuery<unknown>((headers, signal) =>
    api.GET("/api/v1/projects/{projectId}/deployments/{deploymentId}", {
      params: { path: { projectId, deploymentId } },
      headers,
      signal,
    }),
  );
  return async (context: { signal: AbortSignal }): Promise<DeploymentDetail> =>
    parseDetail(await read(context));
}
