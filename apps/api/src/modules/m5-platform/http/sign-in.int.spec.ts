// Integration tests for POST /auth/sign-in, POST /auth/sign-out and GET /auth/me (M5.2.F02,
// ADR-019 rules 1.5, 3.1 and 5, #130). Real PostgreSQL (TST-04) and the real Nest pipeline:
// CSRF guard, session guard, throttler, schema pipe, problem filter.
import { randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { testDatabase } from "../../../../test/support/db/test-database.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { hashPassword } from "../application/password-hashing.js";
import { hashSessionToken } from "../application/session.service.js";
import { sessions } from "../infra/tables/sessions.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class SignInTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
// Committed rows (the app uses its own pool): a unique e-mail domain per run, removed afterwards.
const run = randomUUID();
const emailDomain = `sign-in-${run}.example.test`;
const emailFor = (name: string) => `${name}@${emailDomain}`;
/** `CHAINOPS_COOKIE_SECURE=auto` on an http public URL: plain name, no Secure (ADR-019 r2.3). */
const COOKIE_NAME = "chainops_session";

describe("auth sign-in, sign-out and me", () => {
  let app: INestApplication;
  let base: string;
  let passwordHash: string;

  const post = (path: string, body?: unknown, cookie?: string, site = "same-origin") =>
    fetch(`${base}/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": site,
        ...(cookie ? { cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const signIn = (email: string, password = PASSWORD) => post("sign-in", { email, password });
  const me = (cookie?: string) => fetch(`${base}/me`, cookie ? { headers: { cookie } } : {});

  /** `name=value` from the Set-Cookie header, ready for a Cookie header. */
  const cookieFrom = (response: Response) => response.headers.get("set-cookie")?.split(";")[0];
  const tokenFrom = (cookie: string | undefined) => cookie?.slice(COOKIE_NAME.length + 1) ?? "";

  const createUser = async (name: string) => {
    const [row] = await testDatabase()
      .insert(users)
      .values({ fullName: name, email: emailFor(name), passwordHash, termsAcceptedAt: new Date() })
      .returning({ id: users.id });
    if (!row) throw new Error("user insert returned no row");
    return { id: row.id, email: emailFor(name) };
  };
  const storedUser = async (id: string) => {
    const [row] = await testDatabase().select().from(users).where(eq(users.id, id));
    return row;
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    passwordHash = await hashPassword(PASSWORD);
  });

  // A fresh app per test: the throttler keeps its per-IP hits in memory (ADR-019 r5.1), and every
  // request here comes from 127.0.0.1, so each test starts with an empty bucket.
  beforeEach(async () => {
    app = await NestFactory.create(SignInTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1/auth`;
  });

  afterEach(async () => {
    await app?.close();
  });

  afterAll(async () => {
    delete process.env.CHAINOPS_COOKIE_SECURE;
    const db = testDatabase();
    const ours = db
      .select({ id: users.id })
      .from(users)
      .where(like(users.email, `%@${emailDomain}`));
    await db.delete(sessions).where(inArray(sessions.userId, ours));
    await db.delete(users).where(like(users.email, `%@${emailDomain}`));
  });

  it("[M5.2.F02] correct credentials: 200, identity only, a fresh HttpOnly session cookie", async () => {
    const ada = await createUser("ada");
    const response = await signIn(`  ${ada.email.toUpperCase()} `);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: ada.id, fullName: "ada", email: ada.email });
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(new RegExp(`^${COOKIE_NAME}=[A-Za-z0-9_-]{43}; `));
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    // The database holds the token's hash only (ADR-019 r1.1).
    const token = tokenFrom(cookieFrom(response));
    const [row] = await testDatabase()
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, hashSessionToken(token)));
    expect(row?.userId).toBe(ada.id);
    expect(row?.createdIp).toBeTruthy();
    // ADR-019 r1.5: a second sign-in gets a different token.
    expect(tokenFrom(cookieFrom(await signIn(ada.email)))).not.toBe(token);
  });

  it("[AC-T-M5-006-01] wrong password and unknown e-mail: the same 401 body (no user enumeration)", async () => {
    const bea = await createUser("bea");
    const wrong = await signIn(bea.email, `${PASSWORD}x`);
    const unknown = await signIn(emailFor("nobody"));
    for (const response of [wrong, unknown]) {
      expect(response.status).toBe(401);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
    const strip = (body: Record<string, unknown>) => ({ ...body, correlationId: undefined });
    const [wrongBody, unknownBody] = (await Promise.all([wrong.json(), unknown.json()])) as Record<
      string,
      unknown
    >[];
    expect(wrongBody).toMatchObject({
      status: 401,
      code: "M5_WRONG_CREDENTIALS",
      detail: "Wrong email or password.",
    });
    expect(strip(wrongBody ?? {})).toEqual(strip(unknownBody ?? {}));
  });

  it("[ADR-019 r5.2] five failures lock the account: even the right password gets the generic 401", async () => {
    const cy = await createUser("cy");
    for (let i = 0; i < 5; i++) expect((await signIn(cy.email, "wrong-1!")).status).toBe(401);
    const locked = await storedUser(cy.id);
    expect(locked?.failedLoginCount).toBe(5);
    const waitMs = (locked?.lockedUntil?.getTime() ?? 0) - Date.now();
    expect(waitMs).toBeGreaterThan(50_000);
    expect(waitMs).toBeLessThanOrEqual(60_000);

    const during = await signIn(cy.email);
    expect(during.status).toBe(401);
    expect(await during.json()).toMatchObject({ code: "M5_WRONG_CREDENTIALS" });
    expect((await storedUser(cy.id))?.failedLoginCount).toBe(5);

    // Never permanent: once the wait is over, the right password signs in and clears the streak.
    await testDatabase()
      .update(users)
      .set({ lockedUntil: new Date(Date.now() - 1_000) })
      .where(eq(users.id, cy.id));
    expect((await signIn(cy.email)).status).toBe(200);
    expect(await storedUser(cy.id)).toMatchObject({ failedLoginCount: 0, lockedUntil: null });
  });

  it("[AC-T-M5-006-01] the 11th sign-in in a minute from one IP: 429 PLATFORM_RATE_LIMITED + Retry-After", async () => {
    for (let i = 0; i < 10; i++) expect((await signIn(emailFor("nobody"))).status).toBe(401);
    const limited = await signIn(emailFor("nobody"));
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(limited.headers.get("content-type")).toContain("application/problem+json");
    expect(await limited.json()).toMatchObject({ status: 429, code: "PLATFORM_RATE_LIMITED" });
  });

  it("[ADR-019 r5.5] sign-up has its own per-IP limit: the 11th attempt is 429", async () => {
    // An invalid body is refused after the throttler, so no account is created here.
    const attempt = () => post("sign-up", { email: "x" });
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(400);
    expect((await attempt()).status).toBe(429);
  });

  it("[AC-T-M5-006-02] sign-out deletes the session: the old cookie no longer works", async () => {
    const dee = await createUser("dee");
    const cookie = cookieFrom(await signIn(dee.email));
    expect((await me(cookie)).status).toBe(200);

    const out = await post("sign-out", undefined, cookie);
    expect(out.status).toBe(204);
    expect(out.headers.get("set-cookie")).toMatch(new RegExp(`^${COOKIE_NAME}=; .*Max-Age=0`));
    const left = await testDatabase()
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, hashSessionToken(tokenFrom(cookie))));
    expect(left).toHaveLength(0);

    const after = await me(cookie);
    expect(after.status).toBe(401);
    expect(await after.json()).toMatchObject({ code: "PLATFORM_NOT_AUTHENTICATED" });
  });

  it("[ADR-019 r1.5] sign-out without a cookie still answers 204 and clears the cookie", async () => {
    const out = await post("sign-out");
    expect(out.status).toBe(204);
    expect(out.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("[M5.2.F02] GET /auth/me: the signed-in identity only; 401 without a session", async () => {
    const eve = await createUser("eve");
    const response = await me(cookieFrom(await signIn(eve.email)));
    expect(response.status).toBe(200);
    // Signing in exposes no organizations or projects (AC M5.2.F02).
    expect(await response.json()).toEqual({
      id: eve.id,
      fullName: "eve",
      email: eve.email,
      emailVerifiedAt: null,
    });
    const anonymous = await me();
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toMatchObject({ code: "PLATFORM_NOT_AUTHENTICATED" });
  });

  it("[ADR-019 r3.1] a cross-site sign-in or sign-out is refused before anything happens", async () => {
    const fay = await createUser("fay");
    const crossIn = await post(
      "sign-in",
      { email: fay.email, password: PASSWORD },
      undefined,
      "cross-site",
    );
    expect(crossIn.status).toBe(403);
    expect(crossIn.headers.get("set-cookie")).toBeNull();

    const cookie = cookieFrom(await signIn(fay.email));
    const crossOut = await post("sign-out", undefined, cookie, "cross-site");
    expect(crossOut.status).toBe(403);
    expect((await me(cookie)).status).toBe(200);
  });

  it("[M5.2.F02] the password and its hash are never in a response", async () => {
    const gus = await createUser("gus");
    const texts = await Promise.all(
      [await signIn(gus.email), await signIn(gus.email, `${PASSWORD}x`)].map((r) => r.text()),
    );
    for (const text of texts) {
      expect(text).not.toContain(PASSWORD);
      expect(text).not.toContain("$argon2id$");
    }
  });
});
