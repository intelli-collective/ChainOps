// One GitHub HTTP client for every GitHub REST/OAuth call (#523): a shared timeout and error
// mapping, so no caller invents its own and none of them silently goes without a deadline.
import { UnavailableError } from "../../../../platform/errors/platform.error.js";

export const GITHUB_TIMEOUT_MS = 5_000;

/**
 * fetch() to GitHub with a deadline. Throws only `UnavailableError("github")`: the raw cause
 * could quote a bearer token or OAuth client secret from the request.
 */
export async function githubFetch(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, { ...init, signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) });
  } catch {
    throw new UnavailableError("github");
  }
}

/** Parses a GitHub response body as JSON; a malformed body is `UnavailableError("github")`. */
export async function githubJson<T>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new UnavailableError("github");
  }
}
