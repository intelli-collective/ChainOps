// Integration tests for the global CSRF and session guards (ADR-019 rules 1-3, #116) and the
// sessions repository. Real PostgreSQL (TST-04), real Nest pipeline, test-only routes.
import { randomUUID } from "node:crypto";
import { All, Controller, Get, Module, Post, type INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { OrganizationId, UserId } from "@chainops/contracts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { testDatabase, withRollbackTx } from "../../../../test/support/db/test-database.js";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { CsrfExempt } from "../../../platform/http/csrf-exempt.decorator.js";
import { Public } from "../../../platform/http/public.decorator.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { hashSessionToken, type AuthenticatedSession } from "../application/session.service.js";
import { SessionsRepository } from "../infra/sessions.repository.js";
import { sessions } from "../infra/tables/sessions.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";
import { CurrentSession } from "./session.guard.js";

// ASSUMPTION: the org scope of ctx comes from the route path in T-M5-011; a fixed test ID here.
const ORG = "019ae000-0000-7000-8000-000000000201" as OrganizationId;
const PUBLIC_URL = "http://localhost:3000";

/** Test-only routes; never part of AppModule. */
@Controller("t-m5-004")
class ProbeController {
  constructor(private readonly contexts: CallContextFactory) {}

  @Get("me")
  me(@CurrentSession() session: AuthenticatedSession) {
    const ctx = this.contexts.create({
      actor: { kind: "user", userId: session.userId },
      organizationId: ORG,
    });
    return { actor: ctx.actor };
  }

  @Post("change")
  change() {
    return { changed: true };
  }

  @All("change-any")
  changeAny() {
    return { changed: true };
  }

  @Public("test-only route")
  @Post("public-change")
  publicChange() {
    return { changed: true };
  }

  @Public("test-only route")
  @CsrfExempt("test-only route: stands in for the HMAC-checked webhook")
  @Post("webhook")
  webhook() {
    return { received: true };
  }
}

@Module({
  imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule],
  controllers: [ProbeController],
})
class ProbeModule {}

// Committed rows (the app uses its own pool), so a fresh user per run and cleanup afterwards.
const userId = randomUUID() as UserId;
const repoUserId = randomUUID() as UserId;
const liveToken = Buffer.alloc(32, 1).toString("base64url");
const expiredToken = Buffer.alloc(32, 2).toString("base64url");
const absoluteExpiredToken = Buffer.alloc(32, 3).toString("base64url");
const hour = 3_600_000;

function sessionRow(token: string, owner: UserId, idleExpiresAt: Date, absoluteExpiresAt: Date) {
  return { tokenHash: hashSessionToken(token), userId: owner, idleExpiresAt, absoluteExpiresAt };
}

async function seed(): Promise<void> {
  const db = testDatabase();
  await db.insert(users).values({
    id: userId,
    fullName: "Session Probe",
    email: `session-probe-${userId}@example.test`,
    // Placeholder string, not a real password hash (TST-07).
    passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
    termsAcceptedAt: new Date(),
  });
  const now = Date.now();
  await db
    .insert(sessions)
    .values([
      sessionRow(liveToken, userId, new Date(now + hour), new Date(now + 2 * hour)),
      sessionRow(expiredToken, userId, new Date(now - hour), new Date(now + hour)),
      sessionRow(absoluteExpiredToken, userId, new Date(now + hour), new Date(now - hour)),
    ]);
}

const cookie = (token: string) => ({ cookie: `chainops_session=${token}` });

describe("session and CSRF guards", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    await seed();
    app = await NestFactory.create(ProbeModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/api/v1/t-m5-004`;
  });

  afterAll(async () => {
    await app?.close();
    const db = testDatabase();
    await db.delete(sessions).where(eq(sessions.userId, userId));
    await db.delete(users).where(eq(users.id, userId));
  });

  it("[AC-T-M5-004-01] answers 401 PLATFORM_NOT_AUTHENTICATED without a cookie", async () => {
    const response = await fetch(`${url}/me`);
    expect(response.status).toBe(401);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_AUTHENTICATED" });
  });

  it("[AC-T-M5-004-01] answers 401 for an idle-expired and an absolute-expired session", async () => {
    for (const token of [expiredToken, absoluteExpiredToken]) {
      const response = await fetch(`${url}/me`, { headers: cookie(token) });
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_AUTHENTICATED" });
    }
  });

  it("[AC-T-M5-004-01] answers 401 for an unknown or malformed token", async () => {
    for (const token of [Buffer.alloc(32, 9).toString("base64url"), "garbage"]) {
      const response = await fetch(`${url}/me`, { headers: cookie(token) });
      expect(response.status).toBe(401);
    }
  });

  it("[AC-T-M5-004-02] puts the session's user id in ctx.actor in a guarded handler", async () => {
    const response = await fetch(`${url}/me`, { headers: cookie(liveToken) });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ actor: { kind: "user", userId } });
  });

  it("[AC-T-M5-004-01] answers 403 PLATFORM_CSRF_REJECTED on a POST with no Sec-Fetch-Site or Origin", async () => {
    const response = await fetch(`${url}/change`, { method: "POST", headers: cookie(liveToken) });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "PLATFORM_CSRF_REJECTED" });
  });

  it("[ADR-019 r3.1] refuses PUT, PATCH and DELETE without Sec-Fetch-Site or Origin", async () => {
    for (const method of ["PUT", "PATCH", "DELETE"]) {
      const response = await fetch(`${url}/change-any`, { method, headers: cookie(liveToken) });
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ code: "PLATFORM_CSRF_REJECTED" });
    }
    const allowed = await fetch(`${url}/change-any`, {
      method: "DELETE",
      headers: { ...cookie(liveToken), "sec-fetch-site": "same-origin" },
    });
    expect(allowed.status).toBe(200);
  });

  it("[ADR-019 r3.1] refuses cross-site, foreign Origin and Origin: null on a POST", async () => {
    const refused = [
      { "sec-fetch-site": "cross-site" },
      { origin: "https://evil.example" },
      { origin: "null" },
    ];
    for (const headers of refused) {
      const response = await fetch(`${url}/change`, {
        method: "POST",
        headers: { ...cookie(liveToken), ...headers },
      });
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ code: "PLATFORM_CSRF_REJECTED" });
    }
  });

  it("[ADR-019 r3.1] allows a same-origin POST by Sec-Fetch-Site or by Origin", async () => {
    for (const headers of [{ "sec-fetch-site": "same-origin" }, { origin: PUBLIC_URL }]) {
      const response = await fetch(`${url}/change`, {
        method: "POST",
        headers: { ...cookie(liveToken), ...headers },
      });
      expect(response.status).toBe(201);
    }
  });

  it("[ADR-019 r3.1] checks CSRF on @Public routes too, before authentication", async () => {
    const response = await fetch(`${url}/public-change`, {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(response.status).toBe(403);
    const allowed = await fetch(`${url}/public-change`, {
      method: "POST",
      headers: { "sec-fetch-site": "same-origin" },
    });
    expect(allowed.status).toBe(201);
  });

  it("[ADR-019 r3.3] skips the CSRF check only on a route marked @CsrfExempt", async () => {
    const response = await fetch(`${url}/webhook`, { method: "POST" });
    expect(response.status).toBe(201);
  });
});

describe("SessionsRepository", () => {
  const repo = new SessionsRepository();
  const later = (ms: number) => new Date(Date.now() + ms);

  it("[ADR-019 r1.1] stores the token hash and finds the row by it", async () => {
    await withRollbackTx(async (tx) => {
      await tx.insert(users).values({
        id: repoUserId,
        fullName: "Repo Probe",
        email: `repo-probe-${repoUserId}@example.test`,
        passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
        termsAcceptedAt: new Date(),
      });
      const token = Buffer.alloc(32, 4).toString("base64url");
      const created = await repo.insert(
        tx,
        sessionRow(token, repoUserId, later(hour), later(2 * hour)),
      );
      expect(created.tokenHash).not.toBe(token);
      expect((await repo.findByTokenHash(tx, hashSessionToken(token)))?.id).toBe(created.id);
    });
  });

  it("[ADR-019 r9.1] deletes a user's sessions except the kept one", async () => {
    await withRollbackTx(async (tx) => {
      await tx.insert(users).values({
        id: repoUserId,
        fullName: "Repo Probe",
        email: `repo-probe-${repoUserId}@example.test`,
        passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
        termsAcceptedAt: new Date(),
      });
      const ids: string[] = [];
      for (const fill of [5, 6, 7]) {
        const token = Buffer.alloc(32, fill).toString("base64url");
        const row = await repo.insert(
          tx,
          sessionRow(token, repoUserId, later(hour), later(2 * hour)),
        );
        ids.push(row.id);
      }
      const kept = { id: ids[0] ?? "" };
      await repo.deleteByUser(tx, repoUserId, kept.id);
      const left = await tx.select().from(sessions).where(eq(sessions.userId, repoUserId));
      expect(left.map((r) => r.id)).toEqual([kept.id]);
      await repo.deleteById(tx, kept.id);
      expect(await tx.select().from(sessions).where(eq(sessions.userId, repoUserId))).toEqual([]);
    });
  });
});
