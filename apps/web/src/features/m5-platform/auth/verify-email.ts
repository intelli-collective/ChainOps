// Pure rules for /verify-email (M5.2.F01, ADR-019 r9.3, #165). No React, no network.
import type { ErrorMessageTable } from "#api/error-display";
import { UnreadableResponseError } from "./auth";

/** Messages from Error-Codes.md. */
export const verificationMessages: ErrorMessageTable = {
  M5_VERIFICATION_TOKEN_INVALID: "This verification link is not valid any more.",
};

/** The longest token the API takes (email-verification.schema.ts). */
const MAX_TOKEN_LENGTH = 512;

export type Verification =
  | { readonly kind: "loading" }
  | { readonly kind: "verified" }
  | { readonly kind: "invalid" }
  /** Opened without a link while signed in and not yet confirmed. */
  | { readonly kind: "unverified"; readonly email: string }
  | { readonly kind: "unavailable"; readonly error: unknown };

export type Resend =
  | { readonly kind: "idle" }
  | { readonly kind: "pending" }
  | { readonly kind: "queued" }
  | { readonly kind: "not_needed" }
  | { readonly kind: "off" }
  | { readonly kind: "failed"; readonly error: unknown };

export type ResendStatus = "queued" | "not_needed" | "off";

export type Account = { readonly email: string; readonly verified: boolean };

export type VerifyDeps = {
  readonly verify: (token: string) => Promise<void>;
  readonly fetchAccount: () => Promise<Account>;
  readonly resend: () => Promise<ResendStatus>;
};

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

/** GET /api/v1/auth/me: the generated client has no response type for it, so read it here. */
export function parseAccount(value: unknown): Account {
  const { email, emailVerifiedAt } = record(value);
  if (
    typeof email !== "string" ||
    (emailVerifiedAt !== null && typeof emailVerifiedAt !== "string")
  ) {
    throw new UnreadableResponseError("account");
  }
  return { email, verified: emailVerifiedAt !== null };
}

export function parseResendStatus(value: unknown): ResendStatus {
  const { status } = record(value);
  if (status !== "queued" && status !== "not_needed" && status !== "off") {
    throw new UnreadableResponseError("resend");
  }
  return status;
}

const codeOf = (error: unknown): unknown => record(record(error)["problem"])["code"];

/**
 * What to show when the page opens. With a token the link is used; without one the signed-in
 * account is read, and a signed-out visitor is sent to sign-in by the API client.
 */
export async function loadVerification(
  deps: VerifyDeps,
  token: string | undefined,
): Promise<Verification> {
  try {
    if (token === undefined || token === "") {
      const account = await deps.fetchAccount();
      return account.verified ? { kind: "verified" } : { kind: "unverified", email: account.email };
    }
    if (token.length > MAX_TOKEN_LENGTH) return { kind: "invalid" };
    await deps.verify(token);
    return { kind: "verified" };
  } catch (error) {
    return codeOf(error) === "M5_VERIFICATION_TOKEN_INVALID"
      ? { kind: "invalid" }
      : { kind: "unavailable", error };
  }
}

export async function runResend(deps: VerifyDeps): Promise<Resend> {
  try {
    return { kind: await deps.resend() };
  } catch (error) {
    return { kind: "failed", error };
  }
}
