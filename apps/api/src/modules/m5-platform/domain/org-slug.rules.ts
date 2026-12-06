// Organization create rules (M5.3.F01, FR-M5-033, LATER-M5-005 decided in #144). Pure functions.

/**
 * ASSUMPTION (LATER-M5-005, "recommended starting option"): a slug is 3–40 characters of
 * lowercase letters, digits and hyphens. Added: it neither starts nor ends with a hyphen and has
 * no double hyphen, so a URL segment never looks like an option or an empty word. If the owner
 * wants plain `[a-z0-9-]{3,40}`, change only this file and its spec.
 */
export const ORG_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ORG_SLUG_MIN_LENGTH = 3;
export const ORG_SLUG_MAX_LENGTH = 40;

/**
 * ASSUMPTION: slugs that would shadow a fixed route or a product word. Starts from the
 * LATER-M5-005 examples (`api`, `admin`, `settings`, `new`). If a name is missing, a customer can
 * take a slug the web app needs; the fix is one more entry, no migration.
 */
export const RESERVED_ORG_SLUGS: ReadonlySet<string> = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "chainops",
  "dashboard",
  "help",
  "invitations",
  "login",
  "logout",
  "new",
  "orgs",
  "projects",
  "settings",
  "sign-in",
  "sign-out",
  "sign-up",
  "signin",
  "signup",
  "support",
  "www",
]);

/** The stored and compared slug is trimmed and lower-cased (like e-mail in T-01). */
export function normalizeOrgSlug(slug: string): string {
  return slug.trim().toLowerCase();
}

export type SlugProblem = "invalid" | "reserved";

/** `undefined` when the (already normalized) slug may be used. Uniqueness is the database's job. */
export function checkOrgSlug(slug: string): SlugProblem | undefined {
  if (slug.length < ORG_SLUG_MIN_LENGTH || slug.length > ORG_SLUG_MAX_LENGTH) return "invalid";
  if (!ORG_SLUG_PATTERN.test(slug)) return "invalid";
  if (RESERVED_ORG_SLUGS.has(slug)) return "reserved";
  return undefined;
}

/**
 * ASSUMPTION: T-04 says the value set is owned by the M5 UI and gives none. These four sizes
 * are a starting list; the value is informational only (LATER-M5-005). If the UI ships
 * different choices, change this list; stored rows keep working because the column is text.
 */
export const TEAM_SIZE_VALUES = ["just-me", "2-10", "11-50", "51+"] as const;
export type TeamSize = (typeof TEAM_SIZE_VALUES)[number];
