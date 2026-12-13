// Browser calls for the environments screens through the typed client (ADR-003 r4). Responses are
// parsed in environments.ts because the generated client has no response types for these routes.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  parseEditAccess,
  parseEnvironments,
  type CreateEnvironmentRequest,
  type EditAccess,
  type EnvironmentView,
} from "./environments";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export async function fetchEnvironments(
  orgId: string,
  projectId: string,
  signal?: AbortSignal,
): Promise<readonly EnvironmentView[]> {
  return parseEnvironments(
    body(
      await api.GET("/api/v1/orgs/{orgId}/projects/{projectId}/environments", {
        params: { path: { orgId, projectId } },
        signal,
      }),
    ),
  );
}

/** Whether the caller may add environments (ADR-027 r5): decides what is drawn, never what is allowed. */
export async function fetchEditAccess(
  slug: string,
  projectId: string,
  signal?: AbortSignal,
): Promise<EditAccess> {
  return parseEditAccess(
    body(
      await api.GET("/api/v1/orgs/{slug}/projects/{projectId}/permissions", {
        params: { path: { slug, projectId } },
        signal,
      }),
    ),
  );
}

/** The response never echoes the RPC URL, and this function does not return anything from it. */
export async function createEnvironment(
  orgId: string,
  projectId: string,
  request: CreateEnvironmentRequest,
): Promise<void> {
  body(
    await api.POST("/api/v1/orgs/{orgId}/projects/{projectId}/environments", {
      params: { path: { orgId, projectId } },
      body: request,
    }),
  );
}
