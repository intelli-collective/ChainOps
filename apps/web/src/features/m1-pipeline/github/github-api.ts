// Browser calls for the GitHub connection through the typed client (ADR-003 r4).
import { api } from "#api/client";
import { ApiResponseError } from "#api/response-error";
import {
  parseConfigured,
  parseConnection,
  parseGitHubUrl,
  parseInstallOutcome,
  parseSetupSession,
  type GitHubConnection,
  type InstallOutcome,
  type SetupSession,
} from "./github";

type Result = { readonly data?: unknown; readonly error?: unknown; readonly response: Response };

function body(result: Result): unknown {
  if (!result.response.ok) throw new ApiResponseError(result.error, result.response);
  return result.data;
}

export async function fetchConnection(
  orgId: string,
  signal?: AbortSignal,
): Promise<GitHubConnection> {
  return parseConnection(
    body(
      await api.GET("/api/v1/orgs/{orgId}/github/installation", {
        params: { path: { orgId } },
        signal,
      }),
    ),
  );
}

export async function startInstall(orgId: string): Promise<string> {
  return parseGitHubUrl(
    body(
      await api.POST("/api/v1/orgs/{orgId}/github/install/start", { params: { path: { orgId } } }),
    ),
  );
}

export async function finishInstall(input: {
  readonly orgId: string;
  readonly code: string;
  readonly state: string;
  readonly installationId?: string;
}): Promise<InstallOutcome> {
  const { orgId, code, state, installationId } = input;
  return parseInstallOutcome(
    body(
      await api.POST("/api/v1/orgs/{orgId}/github/install/callback", {
        params: { path: { orgId } },
        body: { code, state, ...(installationId === undefined ? {} : { installationId }) },
      }),
    ),
  );
}

export async function fetchSetupConfigured(signal?: AbortSignal): Promise<boolean> {
  return parseConfigured(body(await api.GET("/api/v1/setup/status", { signal })));
}

export async function startSetup(setupToken: string): Promise<SetupSession> {
  return parseSetupSession(body(await api.POST("/api/v1/setup/start", { body: { setupToken } })));
}

export async function finishSetup(input: {
  readonly code: string;
  readonly state: string;
}): Promise<void> {
  body(await api.POST("/api/v1/setup/complete", { body: input }));
}
