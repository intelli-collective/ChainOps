// Pure rules for /forgot-password and /reset-password (M5.2.F03, ADR-019 r6, #166). No React, no
// network. The server stays the authority (ADR-019 r4.2); these checks only save a round trip.
import { passwordMeetsPolicy, PASSWORD_HINT, type FieldErrors } from "./auth";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The longest token the API takes (password-reset.schema.ts). */
const MAX_TOKEN_LENGTH = 512;

/** Error-Codes.md `M5_RESET_TOKEN_INVALID`. */
export const RESET_TOKEN_INVALID_MESSAGE =
  "This reset link is not valid any more. Request a new one.";

export function validateForgot(draft: { readonly email: string }): FieldErrors<"email"> {
  return EMAIL.test(draft.email.trim()) ? {} : { email: "Enter a valid email address." };
}

export function validateReset(draft: {
  readonly password: string;
  readonly confirm: string;
}): FieldErrors<"password" | "confirm"> {
  const errors: FieldErrors<"password" | "confirm"> = {};
  if (!passwordMeetsPolicy(draft.password)) errors.password = PASSWORD_HINT;
  else if (draft.confirm !== draft.password) errors.confirm = "The passwords do not match.";
  return errors;
}

export type ResetDeps = {
  readonly forgot: (email: string) => Promise<void>;
  readonly reset: (token: string, password: string) => Promise<void>;
};

export type ForgotOutcome =
  { readonly kind: "sent" } | { readonly kind: "failed"; readonly error: unknown };

export type ResetOutcome =
  | { readonly kind: "done" }
  /** Unknown, used, replaced or expired link; also a missing or oversized token. */
  | { readonly kind: "invalid" }
  | { readonly kind: "failed"; readonly error: unknown };

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
const codeOf = (error: unknown): unknown => record(record(error)["problem"])["code"];

/** The page says the same thing whether or not the address has an account (ADR-019 r6.3). */
export async function runForgot(deps: ResetDeps, email: string): Promise<ForgotOutcome> {
  try {
    await deps.forgot(email.trim());
    return { kind: "sent" };
  } catch (error) {
    return { kind: "failed", error };
  }
}

export async function runReset(
  deps: ResetDeps,
  token: string | undefined,
  password: string,
): Promise<ResetOutcome> {
  if (token === undefined || token === "" || token.length > MAX_TOKEN_LENGTH) {
    return { kind: "invalid" };
  }
  try {
    await deps.reset(token, password);
    return { kind: "done" };
  } catch (error) {
    return codeOf(error) === "M5_RESET_TOKEN_INVALID"
      ? { kind: "invalid" }
      : { kind: "failed", error };
  }
}
