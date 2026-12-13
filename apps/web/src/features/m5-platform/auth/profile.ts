// Pure rules for the profile menu (C-02, #149, M5.2.F04). No React, no network.
import { toErrorDisplay, type ProblemDetails } from "#api/error-display";
import { ApiResponseError } from "#api/response-error";
import { UnreadableResponseError } from "./auth";

/** Where a signed-out user lands (Figma 6290:44560: Sign Out navigates to the sign-in frame). */
export const SIGN_IN_PATH = "/sign-in";

/** Shown when no readable API answer arrived (API down, offline). */
export const SIGN_OUT_FAILED = "Couldn't sign out. Check your connection and try again.";

/** Avatar letters: first letter of the first and last word of the name, `?` when it is blank. */
export function initials(fullName: string): string {
  const words = fullName.trim().split(/\s+/u).filter(Boolean);
  const first = words[0];
  if (!first) return "?";
  const last = words.length > 1 ? words[words.length - 1]! : "";
  return ([...first][0]! + ([...last][0] ?? "")).toLocaleUpperCase();
}

export type Me = { readonly fullName: string; readonly email: string };

/** GET /api/v1/auth/me: the generated client has no response type for it, so read it here. */
export function parseMe(value: unknown): Me {
  const body =
    typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const { fullName, email } = body;
  if (typeof fullName !== "string" || typeof email !== "string") {
    throw new UnreadableResponseError("account");
  }
  return { fullName, email };
}

export type SignOutDeps = {
  readonly signOut: () => Promise<void>;
  readonly navigate: (path: string) => void;
};
export type SignOutOutcome =
  { readonly ok: true } | { readonly ok: false; readonly message: string };

/** With the API down, the web server's /api proxy answers 500 in plain text, not Problem Details. */
function isProblemDetails(value: unknown): value is ProblemDetails {
  if (typeof value !== "object" || value === null) return false;
  const { code, detail } = value as Record<string, unknown>;
  return typeof code === "string" && typeof detail === "string";
}

/**
 * Ends the session, then leaves the protected screen. On failure the user stays where they are
 * (still signed in) and gets a message chosen by error code (API-23).
 */
export async function performSignOut(deps: SignOutDeps): Promise<SignOutOutcome> {
  try {
    await deps.signOut();
  } catch (error) {
    const problem = error instanceof ApiResponseError ? error.problem : undefined;
    return {
      ok: false,
      message: isProblemDetails(problem) ? toErrorDisplay(problem).message : SIGN_OUT_FAILED,
    };
  }
  deps.navigate(SIGN_IN_PATH);
  return { ok: true };
}
