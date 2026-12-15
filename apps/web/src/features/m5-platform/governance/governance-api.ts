// Browser calls for the Governance tab through the typed client (ADR-003 r4). Responses are parsed
// in governance.ts because the generated client has no response types for these routes.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import { parseSelfApproval, parseSelfApprovalAccess, type EditAccess } from "./governance";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export async function fetchSelfApproval(projectId: string, signal?: AbortSignal): Promise<boolean> {
  return parseSelfApproval(
    body(
      await api.GET("/api/v1/projects/{projectId}/governance", {
        params: { path: { projectId } },
        signal,
      }),
    ),
  );
}

/** Whether the caller may change it (ADR-027 r5): decides what is drawn, never what is allowed. */
export async function fetchSelfApprovalAccess(
  slug: string,
  projectId: string,
  signal?: AbortSignal,
): Promise<EditAccess> {
  return parseSelfApprovalAccess(
    body(
      await api.GET("/api/v1/orgs/{slug}/projects/{projectId}/permissions", {
        params: { path: { slug, projectId } },
        signal,
      }),
    ),
  );
}

/** Answers with the setting the server now holds. */
export async function saveSelfApproval(projectId: string, allow: boolean): Promise<boolean> {
  return parseSelfApproval(
    body(
      await api.POST("/api/v1/projects/{projectId}/governance/set-self-approval", {
        params: { path: { projectId } },
        body: { allow },
      }),
    ),
  );
}
