// Browser calls for the project team (#168) through the typed client (ADR-003 r4). Responses are
// parsed in team.ts because the generated client has no response types for these routes.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { parseManageAccess, parseTeam, type ManageAccess, type Team } from "./team";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export async function fetchTeam(projectId: string, signal?: AbortSignal): Promise<Team> {
  return parseTeam(
    body(
      await api.GET("/api/v1/projects/{projectId}/members", {
        params: { path: { projectId } },
        signal,
      }),
    ),
  );
}

export async function fetchManageAccess(
  slug: string,
  projectId: string,
  signal?: AbortSignal,
): Promise<ManageAccess> {
  return parseManageAccess(
    body(
      await api.GET("/api/v1/orgs/{slug}/projects/{projectId}/permissions", {
        params: { path: { slug, projectId } },
        signal,
      }),
    ),
  );
}

export async function setProjectRole(
  projectId: string,
  userId: string,
  role: "pm" | "developer",
): Promise<void> {
  body(
    await api.POST("/api/v1/projects/{projectId}/members/{userId}/set-role", {
      params: { path: { projectId, userId } },
      body: { role },
    }),
  );
}

export async function removeProjectMember(projectId: string, userId: string): Promise<void> {
  body(
    await api.DELETE("/api/v1/projects/{projectId}/members/{userId}", {
      params: { path: { projectId, userId } },
    }),
  );
}
