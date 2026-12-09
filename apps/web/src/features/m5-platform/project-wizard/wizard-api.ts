// Browser calls for the project wizard through the typed client (ADR-003 r4). Responses are parsed
// in wizard.ts because the generated client has no response types for these routes.
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  parseCreatedProject,
  parseRepositories,
  type CreateProjectBody,
  type CreatedProject,
  type WizardRepository,
} from "./wizard";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

/** M1 repository list for the organization (M1.1.F02). Needs the organization ID, not the slug. */
export async function fetchRepositories(
  orgId: string,
  signal?: AbortSignal,
): Promise<readonly WizardRepository[]> {
  return parseRepositories(
    body(
      await api.GET("/api/v1/orgs/{orgId}/github/repositories", {
        params: { path: { orgId } },
        signal,
      }),
    ),
  );
}

/** One Idempotency-Key per attempt (ADR-024 rule 6.4): a retry with the same key replays the answer. */
export async function createProject(
  slug: string,
  project: CreateProjectBody,
  idempotencyKey: string,
): Promise<CreatedProject> {
  return parseCreatedProject(
    body(
      await api.POST("/api/v1/orgs/{slug}/projects", {
        params: { path: { slug }, header: { "Idempotency-Key": idempotencyKey } },
        body: project,
      }),
    ),
  );
}

/**
 * The Sepolia RPC URL goes to M1 after the project exists (M1.6.F01). The response never echoes it,
 * and this function does not return it either.
 */
export async function createSepoliaEnvironment(
  orgId: string,
  projectId: string,
  rpcUrl: string,
): Promise<void> {
  body(
    await api.POST("/api/v1/orgs/{orgId}/projects/{projectId}/environments", {
      params: { path: { orgId, projectId } },
      body: { name: "Sepolia", network: "sepolia", rpcUrl },
    }),
  );
}
