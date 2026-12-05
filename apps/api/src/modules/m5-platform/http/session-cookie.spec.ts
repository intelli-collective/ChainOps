import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "./csrf.guard.js";
import {
  readSessionToken,
  serializeClearedSessionCookie,
  serializeSessionCookie,
  sessionCookieSettings,
} from "./session-cookie.js";

const TOKEN = "A".repeat(43);
const EXPIRES = new Date("2027-01-04T10:00:00.000Z");

describe("session cookie (ADR-019 rule 2)", () => {
  it("[ADR-019 r2.2] hosted: __Host- prefix, HttpOnly, Secure, SameSite=Lax, Path=/, no Domain", () => {
    const settings = sessionCookieSettings("true", "https://chainops.example.org");
    const cookie = serializeSessionCookie(settings, TOKEN, EXPIRES);
    expect(cookie).toBe(
      `__Host-chainops_session=${TOKEN}; Path=/; HttpOnly; SameSite=Lax; Secure; Expires=Mon, 04 Jan 2027 10:00:00 GMT`,
    );
    expect(cookie).not.toMatch(/domain=/i);
  });

  it("[ADR-019 r2.3] auto keeps Secure and __Host- on an https public URL", () => {
    expect(sessionCookieSettings("auto", "https://chainops.example.org")).toEqual({
      name: "__Host-chainops_session",
      secure: true,
    });
  });

  it("[ADR-019 r2.3] auto drops Secure and the __Host- prefix on http://localhost", () => {
    const settings = sessionCookieSettings("auto", "http://localhost:3000");
    expect(settings).toEqual({ name: "chainops_session", secure: false });
    expect(serializeSessionCookie(settings, TOKEN, EXPIRES)).not.toContain("Secure");
    expect(sessionCookieSettings("false", "https://chainops.example.org").secure).toBe(false);
  });

  it("[ADR-019 r1.5] sign-out cookie expires at once with the same attributes", () => {
    const settings = sessionCookieSettings("true", "https://chainops.example.org");
    expect(serializeClearedSessionCookie(settings)).toBe(
      "__Host-chainops_session=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0",
    );
  });

  it("reads only the configured cookie name from the Cookie header", () => {
    const hosted = sessionCookieSettings("true", "https://chainops.example.org");
    expect(readSessionToken(`a=1; __Host-chainops_session=${TOKEN}; b=2`, hosted)).toBe(TOKEN);
    // A plain-named cookie (e.g. set by a sibling subdomain) is ignored on hosted.
    expect(readSessionToken(`chainops_session=${TOKEN}`, hosted)).toBeUndefined();
    expect(readSessionToken("__Host-chainops_session=", hosted)).toBeUndefined();
    expect(readSessionToken(undefined, hosted)).toBeUndefined();
  });
});

describe("CSRF check (ADR-019 rule 3.1)", () => {
  const ORIGIN = "https://chainops.example.org";

  it("[ADR-019 r3.1] allows Sec-Fetch-Site: same-origin", () => {
    expect(isSameOriginRequest("same-origin", undefined, ORIGIN)).toBe(true);
  });

  it("[ADR-019 r3.1] refuses cross-site, same-site and none even with a matching Origin", () => {
    for (const site of ["cross-site", "same-site", "none"]) {
      expect(isSameOriginRequest(site, ORIGIN, ORIGIN)).toBe(false);
    }
  });

  it("[ADR-019 r3.1] without Sec-Fetch-Site, allows only Origin equal to the public URL", () => {
    expect(isSameOriginRequest(undefined, ORIGIN, ORIGIN)).toBe(true);
    expect(isSameOriginRequest(undefined, "https://evil.example", ORIGIN)).toBe(false);
    expect(isSameOriginRequest(undefined, "null", ORIGIN)).toBe(false);
    expect(isSameOriginRequest(undefined, undefined, ORIGIN)).toBe(false);
  });
});
