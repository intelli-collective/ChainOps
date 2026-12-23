// Integration tests for POST /api/v1/auth/sign-up (M5.2.F01, ADR-019 rules 4 and 8, #129).
// Real PostgreSQL (TST-04) and the real Nest pipeline: CSRF guard, schema pipe, problem filter.
import { randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { type INestApplication, Logger, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { verify } from "@node-rs/argon2";
import { eq, like } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  inject,
  it,
  vi,
} from "vitest";
import { testDatabase } from "../../../../test/support/db/test-database.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { UsersRepository } from "../infra/users.repository.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class SignUpTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
// Committed rows (the app uses its own pool): a unique e-mail domain per run, removed afterwards.
const run = randomUUID();
const emailDomain = `sign-up-${run}.example.test`;
const emailFor = (name: string) => `${name}@${emailDomain}`;

/** Every argument passed to Nest's Logger during a test, flattened to text. */
const logged: string[] = [];
const LOG_METHODS = ["log", "error", "warn", "debug", "verbose", "fatal"] as const;

describe("POST /api/v1/auth/sign-up", () => {
  let app: INestApplication;
  let url: string;

  const signUp = (body: unknown) =>
    fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify(body),
    });

  const body = (overrides: Record<string, unknown> = {}) => ({
    fullName: "Ada Lovelace",
    email: emailFor("ada"),
    password: PASSWORD,
    termsAccepted: true,
    ...overrides,
  });

  const storedUser = async (email: string) => {
    const [row] = await testDatabase().select().from(users).where(eq(users.email, email));
    return row;
  };

  beforeAll(() => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    // The local profile default is `open` (Configuration-List); set it explicitly anyway.
    process.env.CHAINOPS_SIGNUP_MODE = "open";
    // No e-mail job here: this database is shared. email-verification.int.spec.ts covers it.
    process.env.CHAINOPS_EMAIL_VERIFICATION = "off";
    for (const method of LOG_METHODS) {
      vi.spyOn(Logger.prototype, method).mockImplementation((...args: unknown[]) => {
        logged.push(args.map((arg) => inspect(arg, { depth: 10 })).join(" "));
      });
    }
  });

  // A fresh app per test: sign-up is throttled per IP in memory (ADR-019 r5.5, #130) and every
  // request here comes from 127.0.0.1, so each test starts with an empty bucket.
  beforeEach(async () => {
    app = await NestFactory.create(SignUpTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/api/v1/auth/sign-up`;
  });

  afterEach(async () => {
    logged.length = 0;
    await app?.close();
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    delete process.env.CHAINOPS_SIGNUP_MODE;
    delete process.env.CHAINOPS_EMAIL_VERIFICATION;
    await testDatabase()
      .delete(users)
      .where(like(users.email, `%@${emailDomain}`));
  });

  it("[M5.2.F01] happy path: 201 with the account identity; argon2id hash stored", async () => {
    const response = await signUp(
      body({ fullName: "  Ada Lovelace ", email: `  ${emailFor("Ada").toUpperCase()} ` }),
    );
    expect(response.status).toBe(201);
    const json = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(json).sort()).toEqual(["email", "fullName", "id"]);
    expect(json).toMatchObject({ fullName: "Ada Lovelace", email: emailFor("ada") });
    expect(typeof json.id).toBe("string");

    const row = await storedUser(emailFor("ada"));
    expect(row?.id).toBe(json.id);
    expect(row?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await verify(row?.passwordHash ?? "", PASSWORD)).toBe(true);
    expect(row?.termsAcceptedAt).toBeInstanceOf(Date);
    expect(row?.emailVerifiedAt).toBeNull();
    // No session at sign-up (ADR-019 rule 1.5: sessions start at sign-in).
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("[M5.2.F01] the hash and the password are never returned or logged", async () => {
    const response = await signUp(body({ email: emailFor("grace") }));
    expect(response.status).toBe(201);
    const text = await response.text();
    const hash = (await storedUser(emailFor("grace")))?.passwordHash ?? "<missing>";

    const duplicate = await signUp(body({ email: emailFor("grace") }));
    const duplicateText = await duplicate.text();

    for (const output of [text, duplicateText, ...logged]) {
      expect(output).not.toContain(hash);
      expect(output).not.toContain(PASSWORD);
      expect(output).not.toMatch(/passwordHash|password_hash|\$argon2id\$/);
    }
  });

  it("[M5.2.F01] duplicate e-mail (any case or spacing) → 409 M5_EMAIL_ALREADY_REGISTERED", async () => {
    expect((await signUp(body({ email: emailFor("alan") }))).status).toBe(201);
    const response = await signUp(
      body({ fullName: "Someone Else", email: ` ${emailFor("ALAN")} ` }),
    );
    expect(response.status).toBe(409);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(await response.json()).toMatchObject({ code: "M5_EMAIL_ALREADY_REGISTERED" });
    const rows = await testDatabase()
      .select()
      .from(users)
      .where(eq(users.email, emailFor("alan")));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.fullName).toBe("Ada Lovelace");
  });

  it("[M5.2.F01] a password outside the policy → 400 M5_PASSWORD_POLICY_FAILED, no row", async () => {
    const response = await signUp(body({ email: emailFor("weak"), password: "password" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "M5_PASSWORD_POLICY_FAILED" });
    expect(await storedUser(emailFor("weak"))).toBeUndefined();
  });

  it.each([
    ["terms not accepted", { termsAccepted: false }],
    ["terms missing", { termsAccepted: undefined }],
    ["an invalid e-mail", { email: "not-an-email" }],
    ["an empty full name", { fullName: "   " }],
    ["an unknown field", { role: "owner" }],
  ])("[M5.2.F01] %s → 400 PLATFORM_VALIDATION_FAILED", async (_label, overrides) => {
    const response = await signUp(body({ email: emailFor("invalid"), ...overrides }));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "PLATFORM_VALIDATION_FAILED" });
    expect(await storedUser(emailFor("invalid"))).toBeUndefined();
  });

  it.each(["open", "invite", "closed"] as const)(
    "[#152] GET sign-up-options is public and returns only the mode (%s)",
    async (mode) => {
      await app.close();
      process.env.CHAINOPS_SIGNUP_MODE = mode;
      try {
        app = await NestFactory.create(SignUpTestModule, { logger: false });
        app.setGlobalPrefix("api/v1");
        await app.listen(0, "127.0.0.1");
        const response = await fetch(`${await app.getUrl()}/api/v1/auth/sign-up-options`);
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ mode });
        expect(response.headers.get("set-cookie")).toBeNull();
      } finally {
        process.env.CHAINOPS_SIGNUP_MODE = "open";
      }
    },
  );

  it("[#152] GET sign-up-options is throttled per IP: the 11th call in a minute is 429", async () => {
    const options = () => fetch(url.replace("sign-up", "sign-up-options"));
    for (let i = 0; i < 10; i++) expect((await options()).status).toBe(200);
    const limited = await options();
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("[ADR-019 r3.1] a cross-site sign-up is refused before anything is stored", async () => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "cross-site" },
      body: JSON.stringify(body({ email: emailFor("csrf") })),
    });
    expect(response.status).toBe(403);
    expect(await storedUser(emailFor("csrf"))).toBeUndefined();
  });
});

describe("UsersRepository.insert failure", () => {
  beforeAll(() => {
    process.env.DATABASE_URL = inject("databaseUrl");
  });

  it("[M5.2.F01] a non-duplicate failure carries neither the hash nor the row", async () => {
    const hash = `<ARGON2ID_PHC_PLACEHOLDER>-${randomUUID()}`;
    // A non-normalized e-mail breaks users_email_check: PostgreSQL's detail would echo the row.
    const failure = await new UsersRepository()
      .insert(testDatabase(), {
        fullName: "Check Probe",
        email: `Not-Normalized@${emailDomain}`,
        passwordHash: hash,
        termsAcceptedAt: new Date(),
      })
      .then(
        () => undefined,
        (error: unknown) => error,
      );
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe("users insert failed: 23514 (users_email_check)");
    expect((failure as Error).cause).toBeUndefined();
    expect(inspect(failure, { depth: 10 })).not.toContain(hash);
  });
});
