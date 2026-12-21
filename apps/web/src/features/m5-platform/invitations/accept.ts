// Pure rules for the accept-invitation screen (M5.5.F02, #187). No React, no network.
import type { ErrorMessageTable } from "#api/error-display";

/**
 * ASSUMPTION: these shapes mirror `InvitationPreview` / `AcceptedInvitation` in
 * apps/api/src/modules/m5-platform/application/accept-invitation.service.ts; the generated
 * api-client has no response types for these routes.
 */
export type InvitationPreview = {
  readonly inviterName: string | null;
  readonly organizationName: string;
};

/** Messages from Error-Codes.md. */
export const invitationMessages: ErrorMessageTable = {
  M5_INVITATION_NOT_FOUND: "This invitation link is not valid.",
  M5_INVITATION_EXPIRED: "This invitation has expired. Ask for a new one.",
  M5_INVITATION_REVOKED: "This invitation is no longer valid.",
  M5_INVITATION_ALREADY_ACCEPTED: "This invitation was already used.",
  M5_INVITATION_EMAIL_MISMATCH: "Sign in with the e-mail address this invitation was sent to.",
};

/** The codes after which this link can never be used by anyone. */
const CLOSED = [
  "M5_INVITATION_NOT_FOUND",
  "M5_INVITATION_EXPIRED",
  "M5_INVITATION_REVOKED",
  "M5_INVITATION_ALREADY_ACCEPTED",
] as const;
export type ClosedCode = (typeof CLOSED)[number];

export type AcceptState =
  | { readonly kind: "loading" }
  | { readonly kind: "closed"; readonly code: ClosedCode; readonly error?: unknown }
  | { readonly kind: "unavailable"; readonly error: unknown }
  | {
      readonly kind: "ready";
      readonly preview: InvitationPreview;
      readonly pending?: boolean;
      readonly error?: unknown;
    };

export class UnreadableInvitationResponseError extends Error {
  constructor() {
    super("The invitation response could not be read.");
    this.name = "UnreadableInvitationResponseError";
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function parsePreview(value: unknown): InvitationPreview {
  if (!isRecord(value)) throw new UnreadableInvitationResponseError();
  const { inviterName, organizationName } = value;
  if (
    (inviterName !== null && typeof inviterName !== "string") ||
    typeof organizationName !== "string"
  ) {
    throw new UnreadableInvitationResponseError();
  }
  return { inviterName, organizationName };
}

export function parseAcceptedSlug(value: unknown): string {
  const slug = isRecord(value) ? value["organizationSlug"] : undefined;
  if (typeof slug !== "string" || !slug) throw new UnreadableInvitationResponseError();
  return slug;
}

/** The Problem Details `code` of a failed request (`ApiResponseError.problem`). */
export function errorCodeOf(error: unknown): string | undefined {
  const problem = isRecord(error) || error instanceof Error ? error : undefined;
  const details = (problem as { problem?: unknown } | undefined)?.problem;
  return isRecord(details) && typeof details["code"] === "string" ? details["code"] : undefined;
}

export function closedCodeOf(error: unknown): ClosedCode | undefined {
  const code = errorCodeOf(error);
  return CLOSED.find((closed) => closed === code);
}

export type AcceptDeps = {
  readonly preview: (token: string, signal?: AbortSignal) => Promise<InvitationPreview>;
  /** Returns the organization's slug. */
  readonly accept: (token: string) => Promise<string>;
};

/** The longest token the API takes (accept-invitation.schema.ts). */
const MAX_TOKEN_LENGTH = 512;

/** What to show when the page opens. A link without a usable token is simply not valid. */
export async function loadInvitation(
  deps: AcceptDeps,
  token: string | undefined,
  signal?: AbortSignal,
): Promise<AcceptState> {
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return { kind: "closed", code: "M5_INVITATION_NOT_FOUND" };
  }
  try {
    return { kind: "ready", preview: await deps.preview(token, signal) };
  } catch (error) {
    const code = closedCodeOf(error);
    return code ? { kind: "closed", code } : { kind: "unavailable", error };
  }
}

export type AcceptOutcome =
  | { readonly kind: "accepted"; readonly slug: string }
  | { readonly kind: "closed"; readonly code: ClosedCode }
  | { readonly kind: "failed"; readonly error: unknown };

export async function runAccept(deps: AcceptDeps, token: string): Promise<AcceptOutcome> {
  try {
    return { kind: "accepted", slug: await deps.accept(token) };
  } catch (error) {
    const code = closedCodeOf(error);
    return code ? { kind: "closed", code } : { kind: "failed", error };
  }
}

export type OrganizationsOutcome =
  | { readonly kind: "found"; readonly slugs: readonly string[] }
  | { readonly kind: "failed"; readonly error: unknown };

export async function runOpenOrganizations(
  fetchSlugs: () => Promise<readonly string[]>,
): Promise<OrganizationsOutcome> {
  try {
    return { kind: "found", slugs: await fetchSlugs() };
  } catch (error) {
    return { kind: "failed", error };
  }
}

/**
 * Signs out and loads `path` as a new page, so nothing cached for the old account stays. A failed
 * sign-out still loads sign-in: signing in there replaces the session.
 */
export async function runSwitchAccount(
  deps: { readonly signOut: () => Promise<void>; readonly load: (path: string) => void },
  path: string,
): Promise<void> {
  await deps.signOut().catch(() => undefined);
  deps.load(path);
}
