// Browser calls for the environments screens through the typed client (ADR-003 r4). Responses are
// parsed in environments.ts because the generated client has no response types for these routes.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  parseBalance,
  parseConnectionTest,
  parseEditAccess,
  parseEnvironments,
  type BalanceReading,
  type ConnectionTestView,
  type CreateEnvironmentRequest,
  type EditAccess,
  type EnvironmentView,
  type UpdateEnvironmentRequest,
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

/** Write-only RPC URL: sent here, never returned, and nothing is read back from the response. */
export async function updateEnvironment(
  orgId: string,
  projectId: string,
  environmentId: string,
  request: UpdateEnvironmentRequest,
): Promise<void> {
  body(
    await api.PATCH("/api/v1/orgs/{orgId}/projects/{projectId}/environments/{environmentId}", {
      params: { path: { orgId, projectId, environmentId } },
      body: request,
    }),
  );
}

export async function testConnection(
  orgId: string,
  projectId: string,
  environmentId: string,
): Promise<ConnectionTestView> {
  return parseConnectionTest(
    body(
      await api.POST(
        "/api/v1/orgs/{orgId}/projects/{projectId}/environments/{environmentId}/test-connection",
        { params: { path: { orgId, projectId, environmentId } } },
      ),
    ),
  );
}

export async function fetchBalance(
  orgId: string,
  projectId: string,
  environmentId: string,
  signal?: AbortSignal,
): Promise<BalanceReading> {
  return parseBalance(
    body(
      await api.GET(
        "/api/v1/orgs/{orgId}/projects/{projectId}/environments/{environmentId}/balance",
        { params: { path: { orgId, projectId, environmentId } }, signal },
      ),
    ),
  );
}
