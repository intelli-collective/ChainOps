// Integration tests for e-mail verification: sign-up, the `m5.send-email` job, POST
// /auth/verify-email and /auth/resend-verification (M5.2.F01, ADR-019 rules 7.2 and 9.3, #165).
// Real PostgreSQL (TST-04), the real Nest pipeline and pg-boss outbox. The worker is stood in for
// by running the real SendEmailService on the queued payload with a capturing e-mail sender.
import { createHash, randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { m5, type SendEmailPayload, type UserId } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { SendEmailService } from "../application/send-email.service.js";
import type { EmailMessage } from "../domain/email-templates.js";
import { EmailVerificationTokenStore } from "../infra/email-verification-token.store.js";
import { EmailVerificationTokensRepository } from "../infra/email-verification-tokens.repository.js";
import { TEAM_SIZE_VALUES } from "../domain/org-slug.rules.js";
import { emailVerificationTokens } from "../infra/tables/email-verification-tokens.table.js";
import { users } from "../infra/tables/users.table.js";
import { UsersRepository } from "../infra/users.repository.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class VerificationTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const DOMAIN = "verification.example.test";
const INVALID = "M5_VERIFICATION_TOKEN_INVALID";

const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");

interface Account {
  id: string;
  email: string;
  cookie: string;
}

// Each case boots a sign-up and argon2 hashes; the default 5 s is too short on a loaded machine.
describe("e-mail verification", { timeout: 30_000 }, () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  const db = () => app.get(DatabaseService).db;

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
  const codeOf = async (response: Response) => ((await response.json()) as { code: string }).code;

  const signUp = async (): Promise<Account> => {
    const email = `new.${randomUUID().slice(0, 8)}@${DOMAIN}`;
    const created = await post("auth/sign-up", {
      fullName: "Ada Lovelace",
      email,
      password: PASSWORD,
      termsAccepted: true,
    });
    expect(created.status).toBe(201);
    const { id } = (await created.json()) as { id: string };
    const signedIn = await post("auth/sign-in", { email, password: PASSWORD });
    const cookie = (signedIn.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    return { id, email, cookie };
  };

  const emailJobs = async (userId: string): Promise<SendEmailPayload[]> => {
    const { rows } = await db().execute(
      sql`select data from pgboss.job where name = ${"m5.send-email"} and data->>'subjectId' = ${userId} order by created_on`,
    );
    return rows.map((row) => row.data as SendEmailPayload);
  };

  /** What the worker does with one job. Returns the e-mail, or undefined when it sends none. */
  const deliver = async (payload: SendEmailPayload): Promise<EmailMessage | undefined> => {
    let sent: EmailMessage | undefined;
    const service = new SendEmailService(
      app.get<m5.PermissionService>(m5.PERMISSION_SERVICE, { strict: false }),
      app.get(DatabaseService),
      [
        new EmailVerificationTokenStore(
          new UsersRepository(),
          new EmailVerificationTokensRepository(),
        ),
      ],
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
    expect(link.origin + link.pathname).toBe(`${PUBLIC_URL}/verify-email`);
    return link.searchParams.get("token") ?? "";
  };

  const verify = (token: string) => post("auth/verify-email", { token });
  const resend = (account: Account) => post("auth/resend-verification", undefined, account.cookie);
  const verifiedAt = async (id: string) => {
    const [row] = await db().select().from(users).where(eq(users.id, id));
    return row?.emailVerifiedAt;
  };

  const start = async (mode: "required" | "optional" | "off") => {
    process.env.CHAINOPS_EMAIL_VERIFICATION = mode;
    app = await NestFactory.create(VerificationTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.get(QueueService).start();
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
  };

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    process.env.CHAINOPS_SIGNUP_MODE = "open";
  });

  afterAll(async () => {
    delete process.env.CHAINOPS_EMAIL_VERIFICATION;
    delete process.env.CHAINOPS_SIGNUP_MODE;
    await database?.stop();
  });

  describe("required on this instance", () => {
    // A fresh app per test: the auth routes are throttled per IP in memory (ADR-019 r5.5).
    beforeEach(() => start("required"));
    afterEach(() => app?.close());

    it("[AC-165-01] sign up, open the link: the account is verified", async () => {
      const account = await signUp();
      const jobs = await emailJobs(account.id);
      expect(jobs).toHaveLength(1);
      expect(jobs[0]).toMatchObject({
        emailKind: "email_verification",
        actor: { kind: "system", component: "m5.email" },
        orgId: "00000000-0000-0000-0000-000000000000",
      });

      const token = await linkToken(account.id);
      const [stored] = await db()
        .select()
        .from(emailVerificationTokens)
        .where(eq(emailVerificationTokens.userId, account.id));
      expect(stored?.tokenHash).toBe(sha256(token));
      expect(JSON.stringify(await emailJobs(account.id))).not.toContain(token);
      expect(await verifiedAt(account.id)).toBeNull();

      expect((await verify(token)).status).toBe(204);
      expect(await verifiedAt(account.id)).toBeInstanceOf(Date);
    });

    it("[AC-165-02] the same link a second time is refused", async () => {
      const account = await signUp();
      const token = await linkToken(account.id);
      expect((await verify(token)).status).toBe(204);
      const first = await verifiedAt(account.id);

      const again = await verify(token);
      expect(again.status).toBe(400);
      expect(await codeOf(again)).toBe(INVALID);
      expect(await verifiedAt(account.id)).toEqual(first);
    });

    it("[AC-165-03] after resend the new link works and the old one does not", async () => {
      const account = await signUp();
      const oldToken = await linkToken(account.id);

      const response = await resend(account);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ status: "queued" });
      const newToken = await linkToken(account.id);

      const refused = await verify(oldToken);
      expect(refused.status).toBe(400);
      expect(await codeOf(refused)).toBe(INVALID);
      expect((await verify(newToken)).status).toBe(204);
    });

    it("[#165] an expired or unknown token → M5_VERIFICATION_TOKEN_INVALID", async () => {
      const account = await signUp();
      const token = await linkToken(account.id);
      await db()
        .update(emailVerificationTokens)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(emailVerificationTokens.userId, account.id));
      for (const candidate of [token, "not-a-token"]) {
        const response = await verify(candidate);
        expect(response.status).toBe(400);
        expect(await codeOf(response)).toBe(INVALID);
      }
      expect(await verifiedAt(account.id)).toBeNull();
    });

    it("[#165] the job delivered twice leaves only the newest link alive", async () => {
      const account = await signUp();
      const first = await linkToken(account.id);
      const second = await linkToken(account.id);
      expect(await codeOf(await verify(first))).toBe(INVALID);
      expect((await verify(second)).status).toBe(204);
    });

    it("[#165] a click while the job makes a new link waits for it, without a deadlock", async () => {
      const account = await signUp();
      const token = await linkToken(account.id);
      const users_ = new UsersRepository();
      const tokens = new EmailVerificationTokensRepository();
      let click: Promise<Response> | undefined;
      // The job's steps, paused between its two locks: the account, then the open tokens.
      await app.get(DatabaseService).withTransaction(async (tx) => {
        await users_.lockProfileInTx(tx, account.id as UserId);
        click = verify(token);
        await vi.waitFor(
          async () => {
            const { rows } = await db().execute(
              sql`select count(*)::int as waiting from pg_locks where not granted`,
            );
            expect(rows[0]?.waiting).toBeGreaterThan(0);
          },
          { timeout: 10_000, interval: 50 },
        );
        await tokens.invalidateOpenInTx(tx, account.id as UserId, new Date());
      });
      const response = await (click as Promise<Response>);
      expect(response.status).toBe(400);
      expect(await codeOf(response)).toBe(INVALID);
      expect(await verifiedAt(account.id)).toBeNull();
    });

    it("[#165] a verified account gets no further e-mail", async () => {
      const account = await signUp();
      expect((await verify(await linkToken(account.id))).status).toBe(204);
      expect(await (await resend(account)).json()).toEqual({ status: "not_needed" });
      const jobs = await emailJobs(account.id);
      expect(jobs).toHaveLength(1);
      expect(await deliver(jobs[0] as SendEmailPayload)).toBeUndefined();
    });

    it("[ADR-019 r9.3] an unverified account cannot create an organization", async () => {
      const account = await signUp();
      const org = {
        name: "Acme",
        slug: `acme-${randomUUID().slice(0, 8)}`,
        teamSize: TEAM_SIZE_VALUES[0],
      };
      const refused = await post("orgs", org, account.cookie);
      expect(refused.status).toBe(403);
      expect(await codeOf(refused)).toBe("M5_EMAIL_NOT_VERIFIED");

      expect((await verify(await linkToken(account.id))).status).toBe(204);
      expect((await post("orgs", org, account.cookie)).status).toBe(201);
    });

    it("[#165] resend needs a session; both routes refuse a cross-site request", async () => {
      const account = await signUp();
      expect((await post("auth/resend-verification")).status).toBe(401);
      expect(
        (await post("auth/resend-verification", undefined, account.cookie, "cross-site")).status,
      ).toBe(403);
      expect(
        (await post("auth/verify-email", { token: "x" }, undefined, "cross-site")).status,
      ).toBe(403);
      expect(await emailJobs(account.id)).toHaveLength(1);
    });

    it("[ADR-019 r5.5] resend is throttled per IP", async () => {
      const account = await signUp();
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 11; attempt += 1)
        statuses.push((await resend(account)).status);
      expect(statuses.at(-1)).toBe(429);
    });
  });

  describe("optional or off", () => {
    afterEach(() => app?.close());

    it("[ADR-019 r9.3] optional: the e-mail is sent and an unverified account is not blocked", async () => {
      await start("optional");
      const account = await signUp();
      expect(await emailJobs(account.id)).toHaveLength(1);
      const org = {
        name: "Acme",
        slug: `acme-${randomUUID().slice(0, 8)}`,
        teamSize: TEAM_SIZE_VALUES[0],
      };
      expect((await post("orgs", org, account.cookie)).status).toBe(201);
    });

    it("[ADR-019 r9.3] off: no e-mail is queued", async () => {
      await start("off");
      const account = await signUp();
      expect(await emailJobs(account.id)).toHaveLength(0);
      expect(await (await resend(account)).json()).toEqual({ status: "off" });
    });
  });
});
