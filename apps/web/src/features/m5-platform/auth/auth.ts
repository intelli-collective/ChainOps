// Pure rules for the sign-in and sign-up screens (M5.2.F01, M5.2.F02). No React, no network.
// The server stays the authority (ADR-019 r4.2); these checks only save a round trip.
import type { ErrorMessageTable } from "#api/error-display";

export const PASSWORD_HINT = "Use at least 8 characters with a number and a symbol.";

/** Messages from Error-Codes.md. Keys are checked against the Rule-0 ErrorCode union. */
export const authMessages: ErrorMessageTable = {
  M5_WRONG_CREDENTIALS: "Wrong email or password.",
  M5_PASSWORD_POLICY_FAILED: "Use 8–128 characters with at least one number and one symbol.",
  M5_TERMS_NOT_ACCEPTED: "Accept the terms and privacy policy to continue.",
  M5_EMAIL_ALREADY_REGISTERED:
    "An account with this e-mail exists. Sign in or reset your password.",
  M5_RESET_TOKEN_INVALID: "This reset link is not valid any more. Request a new one.",
  M5_EMAIL_NOT_VERIFIED: "Verify your e-mail address to continue.",
  M5_SIGNUP_CLOSED: "Sign-up is closed on this instance.",
  M5_SIGNUP_INVITE_REQUIRED: "You need an invitation to create an account here.",
  M5_INVITATION_EMAIL_MISMATCH: "Sign in with the e-mail address this invitation was sent to.",
};

export type SignInDraft = { readonly email: string; readonly password: string };
export type SignUpDraft = SignInDraft & {
  readonly fullName: string;
  readonly termsAccepted: boolean;
};
export type FieldErrors<K extends string> = Partial<Record<K, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSignIn(draft: SignInDraft): FieldErrors<keyof SignInDraft> {
  const errors: FieldErrors<keyof SignInDraft> = {};
  if (!EMAIL.test(draft.email.trim())) errors.email = "Enter a valid email address.";
  if (!draft.password) errors.password = "Enter your password.";
  return errors;
}

/** ADR-019 r4.2, same rule as the server (domain/sign-up.rules.ts): code points, \p{Nd}, symbol. */
export function passwordMeetsPolicy(password: string): boolean {
  const length = [...password].length;
  if (length < 8 || length > 128) return false;
  return /\p{Nd}/u.test(password) && /[^\p{L}\p{Nd}\s]/u.test(password);
}

export function validateSignUp(draft: SignUpDraft): FieldErrors<keyof SignUpDraft> {
  const errors: FieldErrors<keyof SignUpDraft> = {};
  if (!draft.fullName.trim()) errors.fullName = "Enter your full name.";
  if (!EMAIL.test(draft.email.trim())) errors.email = "Enter a valid email address.";
  if (!passwordMeetsPolicy(draft.password)) errors.password = PASSWORD_HINT;
  if (!draft.termsAccepted) errors.termsAccepted = authMessages["M5_TERMS_NOT_ACCEPTED"]!;
  return errors;
}

export class UnreadableResponseError extends Error {
  constructor(what: string) {
    super(`Unreadable ${what} response`);
    this.name = "UnreadableResponseError";
  }
}

/** Slugs of the signed-in user's organizations from GET /api/v1/orgs ({ items: [{ slug }] }). */
export function parseOrgSlugs(value: unknown): readonly string[] {
  const items =
    typeof value === "object" && value !== null ? (value as { items?: unknown }).items : undefined;
  if (!Array.isArray(items)) throw new UnreadableResponseError("organizations");
  return items.map((item: unknown) => {
    const slug = typeof item === "object" && item !== null ? (item as { slug?: unknown }).slug : 0;
    if (typeof slug !== "string" || !slug) throw new UnreadableResponseError("organizations");
    return slug;
  });
}

/**
 * ASSUMPTION: the app has no organization-list route, so "the org list" is the user's first
 * organization, or the create-organization screen when they have none. If a list route is added,
 * only this function changes.
 */
export function afterSignInPath(
  slugs: readonly string[],
  orgPath: (slug: string) => string,
): string {
  const [first] = slugs;
  return first === undefined ? "/orgs/new" : orgPath(first);
}

/** Only used to resolve a path; `.invalid` can never be a real host (RFC 2606). */
const APP_ORIGIN = "http://app.invalid";

/**
 * The `returnTo` query value, or undefined unless it is a path inside this app. It comes from the
 * address bar, so anything that would leave the site (`//host`, `/\host`, a URL) is dropped.
 */
export function safeReturnPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/")) return undefined;
  // `//[` and the like are not URLs: `new URL` would throw and take the page down with it.
  if (!URL.canParse(value, APP_ORIGIN)) return undefined;
  const url = new URL(value, APP_ORIGIN);
  // `/..//host` keeps the origin here but would leave the site when navigated to.
  if (url.origin !== APP_ORIGIN || url.pathname.startsWith("//")) return undefined;
  return `${url.pathname}${url.search}`;
}

/** The token of an invitation link the person is returning to (#187). */
export function invitationTokenFrom(returnPath: string | undefined): string | undefined {
  if (returnPath === undefined) return undefined;
  const url = new URL(returnPath, APP_ORIGIN);
  if (url.pathname !== "/invitations/accept") return undefined;
  return url.searchParams.get("token") || undefined;
}

export function withReturnPath(page: "/sign-in" | "/sign-up", returnPath: string | undefined) {
  return returnPath === undefined ? page : `${page}?returnTo=${encodeURIComponent(returnPath)}`;
}

export type SignUpMode = "open" | "invite" | "closed";

/** What the sign-up page shows. The server stays the authority: this only saves a typed-in form. */
export type SignUpView = "form" | "invite-needed" | "closed";

/**
 * `invite` mode needs an invitation link (`returnTo=/invitations/accept?token=…`, #187);
 * `undefined` (mode not known yet or the lookup failed) shows the form, and the server refuses.
 */
export function signUpView(
  mode: SignUpMode | undefined,
  returnPath: string | undefined,
): SignUpView {
  if (mode === "closed") return "closed";
  if (mode === "invite" && invitationTokenFrom(returnPath) === undefined) return "invite-needed";
  return "form";
}

export function parseSignUpMode(data: unknown): SignUpMode | undefined {
  const mode = (data as { mode?: unknown } | null)?.mode;
  return mode === "open" || mode === "invite" || mode === "closed" ? mode : undefined;
}

export type SignUpRequest = SignUpDraft & {
  readonly termsAccepted: true;
  /** Lets an invited person register on an `invite`-mode instance (ADR-019 r8.1). */
  readonly invitationToken?: string;
};

export type AuthDeps = {
  readonly signIn: (input: { email: string; password: string }) => Promise<void>;
  readonly signUp: (input: SignUpRequest) => Promise<void>;
  readonly fetchOrgSlugs: () => Promise<readonly string[]>;
  readonly orgPath: (slug: string) => string;
};
export type FlowOutcome =
  | { readonly kind: "failed"; readonly error: unknown }
  | { readonly kind: "done"; readonly path: string }
  | { readonly kind: "sign-in-needed" };

/** The session exists once sign-in succeeds, so a failed org lookup must not look like a failed sign-in. */
async function destination(deps: AuthDeps): Promise<string> {
  try {
    return afterSignInPath(await deps.fetchOrgSlugs(), deps.orgPath);
  } catch {
    return "/orgs/new";
  }
}

export async function runSignIn(
  deps: AuthDeps,
  input: SignInDraft,
  returnPath?: string,
): Promise<FlowOutcome> {
  try {
    await deps.signIn(input);
  } catch (error) {
    return { kind: "failed", error };
  }
  return { kind: "done", path: returnPath ?? (await destination(deps)) };
}

/**
 * ASSUMPTION: sign-up creates no session (sign-up.service.ts), so sign in with the same
 * credentials. If that step fails the account already exists: send the user to sign-in rather
 * than leave them on a form whose retry returns M5_EMAIL_ALREADY_REGISTERED.
 */
export async function runSignUp(
  deps: AuthDeps,
  draft: SignUpDraft,
  returnPath?: string,
): Promise<FlowOutcome> {
  const invitationToken = invitationTokenFrom(returnPath);
  try {
    await deps.signUp({
      ...draft,
      termsAccepted: true,
      ...(invitationToken === undefined ? {} : { invitationToken }),
    });
  } catch (error) {
    return { kind: "failed", error };
  }
  try {
    await deps.signIn({ email: draft.email, password: draft.password });
  } catch {
    return { kind: "sign-in-needed" };
  }
  return { kind: "done", path: returnPath ?? (await destination(deps)) };
}
