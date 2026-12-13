// Browser API calls for the Deploy Wizard through @chainops/api-client (ADR-003 r4).
import type { ProjectId, RunId } from "@chainops/contracts";
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  type CandidateRun,
  type RunEligibility,
  type WizardOptions,
  parseEligibility,
  parseOptions,
  parseRunsPage,
} from "./wizard";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export async function fetchProjectRuns(
  projectId: ProjectId,
  cursor?: string | null,
  signal?: AbortSignal,
): Promise<{ readonly items: ReadonlyArray<CandidateRun>; readonly nextCursor: string | null }> {
  return parseRunsPage(
    body(
      await api.GET("/api/v1/projects/{projectId}/runs", {
        params: {
          path: { projectId },
          query: cursor ? { limit: 25, cursor } : { limit: 25 },
        },
        signal,
      }),
    ),
  );
}

export async function fetchRunEligibility(
  projectId: ProjectId,
  runIds: ReadonlyArray<RunId>,
  signal?: AbortSignal,
): Promise<ReadonlyArray<RunEligibility>> {
  if (runIds.length === 0) return [];
  return parseEligibility(
    body(
      await api.GET("/api/v1/projects/{projectId}/deployments/eligibility", {
        params: {
          path: { projectId },
          query: { runIds: runIds.slice(0, 25).join(",") as unknown as string[] },
        },
        signal,
      }),
    ),
  );
}

export async function fetchDeploymentOptions(
  projectId: ProjectId,
  runId: RunId,
  signal?: AbortSignal,
): Promise<WizardOptions> {
  const parsed = parseOptions(
    body(
      await api.GET("/api/v1/projects/{projectId}/deployments/options", {
        params: { path: { projectId }, query: { runId } },
        signal,
      }),
    ),
  );
  if (!parsed) throw new Error("Malformed deployment options response.");
  return parsed;
}
