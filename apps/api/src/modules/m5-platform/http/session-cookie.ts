// Session cookie name and attributes (ADR-019 rule 2, IMP-S-030). Same-origin topology: no
// Domain attribute, so the cookie stays on the host that serves the web app and `/api/*`.

export type CookieSecureSetting = "auto" | "true" | "false";

export interface SessionCookieSettings {
  readonly name: "__Host-chainops_session" | "chainops_session";
  readonly secure: boolean;
}

/**
 * `true` → `__Host-` + Secure. `false` → plain name, no Secure (refused on hosted by config).
 * `auto` → Secure only when CHAINOPS_PUBLIC_URL is https (rule 2.3).
 * ASSUMPTION: `auto` decides by the configured public URL, not by each request's scheme,
 * because the API sits behind the reverse proxy and sees plain http. If per-request detection
 * is wanted, this needs a trusted X-Forwarded-Proto.
 */
export function sessionCookieSettings(
  setting: CookieSecureSetting,
  publicUrl: string,
): SessionCookieSettings {
  const secure = setting === "true" || (setting === "auto" && publicUrl.startsWith("https://"));
  return { name: secure ? "__Host-chainops_session" : "chainops_session", secure };
}

function attributes(settings: SessionCookieSettings): string {
  return `Path=/; HttpOnly; SameSite=Lax${settings.secure ? "; Secure" : ""}`;
}

/**
 * The `Set-Cookie` value after sign-in.
 * ASSUMPTION: the browser keeps the cookie until the session's absolute expiry; the server's
 * idle check stays the authority. If a browser-session cookie is wanted, drop `Expires`.
 */
export function serializeSessionCookie(
  settings: SessionCookieSettings,
  token: string,
  expiresAt: Date,
): string {
  return `${settings.name}=${token}; ${attributes(settings)}; Expires=${expiresAt.toUTCString()}`;
}

/** The `Set-Cookie` value that removes the cookie at sign-out. */
export function serializeClearedSessionCookie(settings: SessionCookieSettings): string {
  return `${settings.name}=; ${attributes(settings)}; Max-Age=0`;
}

/** The session token from a `Cookie` request header, or undefined. */
export function readSessionToken(
  cookieHeader: string | undefined,
  settings: SessionCookieSettings,
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const pair of cookieHeader.split(";")) {
    const separator = pair.indexOf("=");
    if (separator === -1) continue;
    if (pair.slice(0, separator).trim() === settings.name) {
      return pair.slice(separator + 1).trim() || undefined;
    }
  }
  return undefined;
}
