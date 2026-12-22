// Integration tests for password reset: POST /auth/forgot-password, the `m5.send-email` job and
// POST /auth/reset-password (M5.2.F03, ADR-019 rule 6, #166). Real PostgreSQL (TST-04), the real
// Nest pipeline and pg-boss outbox. The worker is stood in for by running the real SendEmailService
// on the queued payload with a capturing e-mail sender.
import { createHash, randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { m5, type SendEmailPayload } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { SendEmailService } from "../application/send-email.service.js";
import type { EmailMessage } from "../domain/email-templates.js";
import { PasswordResetTokenStore } from "../infra/password-reset-token.store.js";
import { PasswordResetTokensRepository } from "../infra/password-reset-tokens.repository.js";
import { passwordResetTokens } from "../infra/tables/password-reset-tokens.table.js";
import { sessions } from "../infra/tables/sessions.table.js";
import { users } from "../infra/tables/users.table.js";
import { UsersRepository } from "../infra/users.repository.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class ResetTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only values, not real credentials (TST-07).
const OLD_PASSWORD = "<TEST_PASSWORD>1";
const NEW_PASSWORD = "<NEW_TEST_PASSWORD>2";
const DOMAIN = "reset.example.test";
const INVALID = "M5_RESET_TOKEN_INVALID";

const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

interface Account {
  id: string;
  email: string;
  cookie: string;
}

describe("password reset", { timeout: 30_000 }, () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  const db = () => app.get(DatabaseService).db;

  const post = (path: string, body?: unknown, cookie?: string) =>
    fetch(`${base}/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        ...(cookie ? { cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const codeOf = async (response: Response) => ((await response.json()) as { code: string }).code;

  const signIn = async (email: string, password: string) => {
    const response = await post("auth/sign-in", { email, password });
    const cookie = (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    return { status: response.status, cookie };
  };

  const signUp = async (): Promise<Account> => {
    const email = `new.${randomUUID().slice(0, 8)}@${DOMAIN}`;
    const created = await post("auth/sign-up", {
      fullName: "Ada Lovelace",
      email,
      password: OLD_PASSWORD,
      termsAccepted: true,
    });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };
    const { cookie } = await signIn(email, OLD_PASSWORD);
    return { id, email, cookie };
  };

  const emailJobs = async (userId: string): Promise<SendEmailPayload[]> => {
    const { rows } = await db().execute(
      sql`select data from pgboss.job where name = ${"m5.send-email"} and data->>'subjectId' = ${userId} order by created_on`,
    );
    return rows.map((row) => row.data as SendEmailPayload);
  };

  const deliver = async (payload: SendEmailPayload): Promise<EmailMessage | undefined> => {
    let sent: EmailMessage | undefined;
    const service = new SendEmailService(
      app.get<m5.PermissionService>(m5.PERMISSION_SERVICE, { strict: false }),
      app.get(DatabaseService),
      [new PasswordResetTokenStore(new UsersRepository(), new PasswordResetTokensRepository())],
      {
        send: (message) => {
          sent = message;
          return Promise.resolve();
        },
      },
      app.get(ConfigService),
      { log: () => {}, warn: () => {}, error: () => {} },
    );
    await service.send(payload);
    return sent;
  };

  /** Runs the newest queued job and returns the token in the e-mail's link. */
  const linkToken = async (userId: string): Promise<string> => {
    const jobs = await emailJobs(userId);
    const message = await deliver(jobs.at(-1) as SendEmailPayload);
    const link = new URL(message?.link ?? "");
    expect(link.origin + link.pathname).toBe(`${PUBLIC_URL}/reset-password`);
    return link.searchParams.get("token") ?? "";
  };

  const forgot = (email: string) => post("auth/forgot-password", { email });
  const reset = (token: string, password = NEW_PASSWORD) =>
    post("auth/reset-password", { token, password });
  const me = (cookie: string) =>
    fetch(`${base}/auth/me`, { headers: { cookie, "sec-fetch-site": "same-origin" } });

  /** Moves the user's tokens back in time, past the one-request-per-minute window. */
  const ageTokens = (userId: string) =>
    db()
      .update(passwordResetTokens)
      .set({ createdAt: new Date(Date.now() - 5 * 60_000) })
      .where(eq(passwordResetTokens.userId, userId));

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    process.env.CHAINOPS_SIGNUP_MODE = "open";
    process.env.CHAINOPS_EMAIL_VERIFICATION = "off";
  });

  afterAll(async () => {
    delete process.env.CHAINOPS_EMAIL_VERIFICATION;
    delete process.env.CHAINOPS_SIGNUP_MODE;
    await database?.stop();
  });

  // A fresh app per test: the auth routes are throttled per IP in memory (ADR-019 r5.5).
  beforeEach(async () => {
    app = await NestFactory.create(ResetTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.get(QueueService).start();
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
  });
  afterEach(() => app?.close());

  it("[AC-M5.2.F03-01] a known and an unknown e-mail get the same answer; only one e-mail is queued", async () => {
    const account = await signUp();
    const known = await forgot(account.email);
    const unknown = await forgot(`nobody.${randomUUID().slice(0, 8)}@${DOMAIN}`);
    expect(known.status).toBe(204);
    expect(unknown.status).toBe(204);
    expect(await known.text()).toBe(await unknown.text());
    const jobs = await emailJobs(account.id);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ emailKind: "password_reset", subjectId: account.id });
  });

  it("[AC-M5.2.F03-02] the new password signs in and the old one does not; the token is stored hashed", async () => {
    const account = await signUp();
    await forgot(account.email);
    const token = await linkToken(account.id);
    const [stored] = await db()
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, account.id));
    expect(stored?.tokenHash).toBe(sha256(token));
    expect(JSON.stringify(await emailJobs(account.id))).not.toContain(token);

    expect((await reset(token)).status).toBe(204);
    expect((await signIn(account.email, NEW_PASSWORD)).status).toBe(200);
    expect((await signIn(account.email, OLD_PASSWORD)).status).toBe(401);
  });

  it("[AC-M5.2.F03-03] every session of the account is signed out by the reset", async () => {
    const account = await signUp();
    const second = await signIn(account.email, OLD_PASSWORD);
    expect((await me(account.cookie)).status).toBe(200);
    expect((await me(second.cookie)).status).toBe(200);

    await forgot(account.email);
    expect((await reset(await linkToken(account.id))).status).toBe(204);

    expect((await me(account.cookie)).status).toBe(401);
    expect((await me(second.cookie)).status).toBe(401);
    expect(await db().select().from(sessions).where(eq(sessions.userId, account.id))).toEqual([]);
  });

  it("[AC-M5.2.F03-04] the same link a second time is refused", async () => {
    const account = await signUp();
    await forgot(account.email);
    const token = await linkToken(account.id);
    expect((await reset(token)).status).toBe(204);
    const again = await reset(token, "<ANOTHER_TEST_PASSWORD>3");
    expect(again.status).toBe(400);
    expect(await codeOf(again)).toBe(INVALID);
    expect((await signIn(account.email, NEW_PASSWORD)).status).toBe(200);
  });

  it("[AC-M5.2.F03-05] an expired or unknown token is refused and the password is unchanged", async () => {
    const account = await signUp();
    await forgot(account.email);
    const token = await linkToken(account.id);
    await db()
      .update(passwordResetTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(passwordResetTokens.userId, account.id));
    for (const candidate of [token, "not-a-token"]) {
      const response = await reset(candidate);
      expect(response.status).toBe(400);
      expect(await codeOf(response)).toBe(INVALID);
    }
    expect((await signIn(account.email, OLD_PASSWORD)).status).toBe(200);
  });

  it("[AC-M5.2.F03-06] the job delivered twice, or a new request, leaves only the newest link alive", async () => {
    const account = await signUp();
    await forgot(account.email);
    const first = await linkToken(account.id);
    const second = await linkToken(account.id);
    expect(await codeOf(await reset(first))).toBe(INVALID);

    await ageTokens(account.id);
    await forgot(account.email);
    expect(await emailJobs(account.id)).toHaveLength(2);
    const third = await linkToken(account.id);
    expect(await codeOf(await reset(second))).toBe(INVALID);
    expect((await reset(third)).status).toBe(204);
  });

  it("[AC-M5.2.F03-07] a password that fails the policy is refused and the link still works", async () => {
    const account = await signUp();
    await forgot(account.email);
    const token = await linkToken(account.id);
    for (const weak of ["short1!", "nodigitsorsymbol", "x".repeat(129) + "1!"]) {
      const response = await reset(token, weak);
      expect(response.status).toBe(400);
      expect(await codeOf(response)).toBe("M5_PASSWORD_POLICY_FAILED");
    }
    expect((await reset(token)).status).toBe(204);
  });

  it("[AC-M5.2.F03-08] two requests with the same link at once: exactly one succeeds", async () => {
    const account = await signUp();
    await forgot(account.email);
    const token = await linkToken(account.id);
    const results = await Promise.all([
      reset(token, "<RACE_PASSWORD_A>1"),
      reset(token, "<RACE_PASSWORD_B>2"),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([204, 400]);
  });

  it("[AC-M5.2.F03-09] a second request inside the minute queues no second e-mail", async () => {
    const account = await signUp();
    await forgot(account.email);
    await linkToken(account.id);
    expect((await forgot(account.email)).status).toBe(204);
    expect(await emailJobs(account.id)).toHaveLength(1);
  });

  it("[AC-M5.2.F03-10] a reset also ends a sign-in lockout", async () => {
    const account = await signUp();
    for (let i = 0; i < 5; i++) await signIn(account.email, "<WRONG_PASSWORD>9");
    const [locked] = await db().select().from(users).where(eq(users.id, account.id));
    expect(locked?.lockedUntil).toBeInstanceOf(Date);
    await forgot(account.email);
    expect((await reset(await linkToken(account.id))).status).toBe(204);
    expect((await signIn(account.email, NEW_PASSWORD)).status).toBe(200);
  });

  it("[AC-M5.2.F03-11] the routes are throttled per IP (429 with Retry-After)", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 11; i++) last = await forgot(`nobody.${i}@${DOMAIN}`);
    expect(last?.status).toBe(429);
    expect(last?.headers.get("retry-after")).toBeTruthy();
  });

  it("[AC-M5.2.F03-28] reset-password is throttled per IP too", async () => {
    let last: Response | undefined;
    for (let i = 0; i < 11; i++) last = await reset("not-a-token");
    expect(last?.status).toBe(429);
    expect(last?.headers.get("retry-after")).toBeTruthy();
  });
});
