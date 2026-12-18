// Browser API calls for the Deploy Wizard through @chainops/api-client (ADR-003 r4).
import type {
  ArtifactId,
  DeploymentAttemptId,
  EnvironmentId,
  ProjectId,
  RunId,
} from "@chainops/contracts";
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
import {
  type ConstructorInfo,
  type PreflightAnswer,
  type PreflightReasonView,
  parseConstructorInfo,
  parsePreflightAnswer,
} from "./parameters";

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

export async function fetchConstructorInfo(
  projectId: ProjectId,
  artifactId: ArtifactId,
  signal?: AbortSignal,
): Promise<ConstructorInfo> {
  const parsed = parseConstructorInfo(
    body(
      await api.GET("/api/v1/projects/{projectId}/deployments/constructor", {
        params: { path: { projectId }, query: { artifactId } },
        signal,
      }),
    ),
  );
  if (!parsed) throw new Error("Malformed constructor response.");
  return parsed;
}

export interface PreflightInput {
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly environmentId: EnvironmentId;
  readonly constructorArgs: ReadonlyArray<unknown>;
  /** Whole wei as a decimal string; "0" unless the constructor is payable (#246). */
  readonly valueWei: string;
}

/** Reads the estimate and the funding check, including the value sent with the deployment. */
export async function runPreflight(
  projectId: ProjectId,
  input: PreflightInput,
  signal?: AbortSignal,
): Promise<PreflightAnswer> {
  const parsed = parsePreflightAnswer(
    body(
      await api.POST("/api/v1/projects/{projectId}/deployments/preflight", {
        params: { path: { projectId } },
        body: { ...input, constructorArgs: [...input.constructorArgs] },
        signal,
      }),
    ),
  );
  if (!parsed) throw new Error("Malformed preflight response.");
  return parsed;
}

/**
 * "Deploy now". The API runs every check again and creates one attempt; a retry with the same
 * Idempotency-Key replays that answer (API-19). Returns the attempt's ID.
 */
export async function requestDeployment(
  projectId: ProjectId,
  input: PreflightInput,
  idempotencyKey: string,
): Promise<DeploymentAttemptId> {
  const created = body(
    await api.POST("/api/v1/projects/{projectId}/deployments", {
      params: { path: { projectId }, header: { "Idempotency-Key": idempotencyKey } },
      body: { ...input, constructorArgs: [...input.constructorArgs] },
    }),
  ) as { readonly id?: unknown } | null | undefined;
  if (typeof created?.id !== "string") throw new Error("Malformed deployment response.");
  return created.id as DeploymentAttemptId;
}

/** The reasons a refused preflight carries (problem `denialReasons`), or an empty list. */
export function preflightReasons(error: unknown): ReadonlyArray<PreflightReasonView> {
  if (!(error instanceof ApiResponseError)) return [];
  const raw = error.problem as { denialReasons?: unknown } | null | undefined;
  const list = raw?.denialReasons;
  if (!Array.isArray(list)) return [];
  const reasons: PreflightReasonView[] = [];
  for (const item of list as ReadonlyArray<Partial<PreflightReasonView> | null>) {
    if (typeof item?.code === "string" && typeof item.message === "string") {
      reasons.push({ code: item.code, message: item.message });
    }
  }
  return reasons;
}
