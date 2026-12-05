// Integration tests for the Idempotency-Key interceptor (ADR-007 rule 12, API-19, #117).
// Real PostgreSQL (TST-04), real Nest pipeline with the global guards, test-only routes.
import { randomUUID } from "node:crypto";
import { Body, Controller, HttpCode, Module, Post, type INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { UserId } from "@chainops/contracts";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { testDatabase } from "../../../../test/support/db/test-database.js";
import { PlatformError } from "../../../platform/errors/platform.error.js";
import { Public } from "../../../platform/http/public.decorator.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { hashSessionToken } from "../application/session.service.js";
import { idempotencyKeys } from "../infra/tables/idempotency-keys.table.js";
import { sessions } from "../infra/tables/sessions.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

const PUBLIC_URL = "http://localhost:3000";

/** Counts business effects per route; the "effect" of each test route. */
const effects = { create: 0, decide: 0, flaky: 0, open: 0 };
let releaseSlow: (() => void) | undefined;

class ProbeConflictError extends PlatformError {
  constructor() {
    super("M5_PROJECT_ARCHIVED", "probe: archived project");
  }
}

/** Test-only routes; never part of AppModule. */
@Controller("t-m5-012")
class ProbeController {
  @Post("create")
  create(@Body() body: { name?: string }) {
    effects.create += 1;
    return { effect: effects.create, name: body.name ?? null };
  }

  @HttpCode(200)
  @Post("decide")
  decide() {
    effects.decide += 1;
    return { effect: effects.decide };
  }

  @Post("slow")
  async slow() {
    await new Promise<void>((resolve) => (releaseSlow = resolve));
    return { done: true };
  }

  /** Fails the first time, succeeds after: a failed command leaves no effect. */
  @Post("flaky")
  flaky() {
    effects.flaky += 1;
    if (effects.flaky === 1) throw new ProbeConflictError();
    return { effect: effects.flaky };
  }

  @Public("test-only route")
  @Post("open")
  open() {
    effects.open += 1;
    return { effect: effects.open };
  }
}

@Module({
  imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule],
  controllers: [ProbeController],
})
class ProbeModule {}

// Committed rows (the app uses its own pool), so fresh users per run and cleanup afterwards.
const alice = randomUUID() as UserId;
const bob = randomUUID() as UserId;
const aliceToken = Buffer.alloc(32, 21).toString("base64url");
const bobToken = Buffer.alloc(32, 22).toString("base64url");
const hour = 3_600_000;

async function seed(): Promise<void> {
  const db = testDatabase();
  for (const id of [alice, bob]) {
    await db.insert(users).values({
      id,
      fullName: "Idempotency Probe",
      email: `idem-probe-${id}@example.test`,
      // Placeholder string, not a real password hash (TST-07).
      passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
      termsAcceptedAt: new Date(),
    });
  }
  const now = Date.now();
  await db.insert(sessions).values(
    [
      [aliceToken, alice],
      [bobToken, bob],
    ].map(([token, userId]) => ({
      tokenHash: hashSessionToken(token as string),
      userId: userId as UserId,
      idleExpiresAt: new Date(now + hour),
      absoluteExpiresAt: new Date(now + 2 * hour),
    })),
  );
}

describe("Idempotency-Key interceptor", () => {
  let app: INestApplication;
  let url: string;

  function post(route: string, options: { token?: string; key?: string; body?: unknown } = {}) {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
    };
    if (options.token) headers.cookie = `chainops_session=${options.token}`;
    if (options.key !== undefined) headers["idempotency-key"] = options.key;
    return fetch(`${url}/${route}`, {
      method: "POST",
      headers,
      body: JSON.stringify(options.body ?? {}),
    });
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    await seed();
    app = await NestFactory.create(ProbeModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/api/v1/t-m5-012`;
  });

  afterAll(async () => {
    await app?.close();
    const db = testDatabase();
    await db.delete(idempotencyKeys).where(inArray(idempotencyKeys.actorUserId, [alice, bob]));
    await db.delete(sessions).where(inArray(sessions.userId, [alice, bob]));
    await db.delete(users).where(inArray(users.id, [alice, bob]));
  });

  it("[AC-T-M5-012-01] same key + same body → same response, one effect", async () => {
    const key = randomUUID();
    const first = await post("create", { token: aliceToken, key, body: { name: "a" } });
    const second = await post("create", { token: aliceToken, key, body: { name: "a" } });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const firstBody = await first.json();
    expect(await second.json()).toEqual(firstBody);
    expect(firstBody).toEqual({ effect: 1, name: "a" });
    expect(effects.create).toBe(1);
  });

  it("[AC-T-M5-012-01] replays with the route's own status code", async () => {
    const key = randomUUID();
    const first = await post("decide", { token: aliceToken, key });
    const second = await post("decide", { token: aliceToken, key });
    expect([first.status, second.status]).toEqual([200, 200]);
    expect(await second.json()).toEqual(await first.json());
    expect(effects.decide).toBe(1);
  });

  it("[AC-T-M5-012-02] same key + different body → 422 PLATFORM_IDEMPOTENCY_KEY_REUSED", async () => {
    const key = randomUUID();
    const before = effects.create;
    expect((await post("create", { token: aliceToken, key, body: { name: "x" } })).status).toBe(
      201,
    );
    const reused = await post("create", { token: aliceToken, key, body: { name: "y" } });
    expect(reused.status).toBe(422);
    expect(reused.headers.get("content-type")).toContain("application/problem+json");
    expect(await reused.json()).toMatchObject({ code: "PLATFORM_IDEMPOTENCY_KEY_REUSED" });
    expect(effects.create).toBe(before + 1);
  });

  it("[AC-T-M5-012-02] same key on a different path → 422", async () => {
    const key = randomUUID();
    expect((await post("decide", { token: aliceToken, key })).status).toBe(200);
    const reused = await post("create", { token: aliceToken, key });
    expect(reused.status).toBe(422);
  });

  it("[API-19] same key + same body while the first is running → 409 IN_PROGRESS", async () => {
    const key = randomUUID();
    const first = post("slow", { token: aliceToken, key });
    // Wait until the first request is inside the handler, so its key row exists.
    for (let i = 0; i < 100 && !releaseSlow; i += 1) await new Promise((r) => setTimeout(r, 20));
    const second = await post("slow", { token: aliceToken, key });
    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({ code: "PLATFORM_IDEMPOTENCY_IN_PROGRESS" });
    releaseSlow?.();
    expect((await first).status).toBe(201);
    const third = await post("slow", { token: aliceToken, key });
    expect(await third.json()).toEqual({ done: true });
  });

  it("[ADR-007 r12] an error response frees the key: the retry runs once more and is stored", async () => {
    const key = randomUUID();
    const failed = await post("flaky", { token: aliceToken, key });
    expect(failed.status).toBe(409);
    expect(await failed.json()).toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
    const retried = await post("flaky", { token: aliceToken, key });
    expect(retried.status).toBe(201);
    const again = await post("flaky", { token: aliceToken, key });
    expect(await again.json()).toEqual(await retried.json());
    expect(effects.flaky).toBe(2);
  });

  it("[ADR-007 r12] keys are per user: another user's same key is a new request", async () => {
    const key = randomUUID();
    const before = effects.create;
    await post("create", { token: aliceToken, key, body: { name: "s" } });
    const other = await post("create", { token: bobToken, key, body: { name: "s" } });
    expect(other.status).toBe(201);
    expect(effects.create).toBe(before + 2);
  });

  it("[ADR-007 r12] no header → no key row, every request runs", async () => {
    const before = effects.create;
    await post("create", { token: aliceToken });
    await post("create", { token: aliceToken });
    expect(effects.create).toBe(before + 2);
  });

  it("[ADR-007 r12] a key that is not one UUID → 400 PLATFORM_VALIDATION_FAILED, no effect", async () => {
    const before = effects.create;
    const response = await post("create", { token: aliceToken, key: "not-a-uuid" });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "PLATFORM_VALIDATION_FAILED" });
    expect(effects.create).toBe(before);
  });

  it("[ADR-007 r12] an expired key row is taken over by a new request", async () => {
    const key = randomUUID();
    const past = new Date(Date.now() - 25 * hour);
    await testDatabase()
      .insert(idempotencyKeys)
      .values({
        actorUserId: alice,
        key,
        requestFingerprint: "old",
        method: "POST",
        path: "/old",
        state: "completed",
        responseStatus: 201,
        responseBody: { old: true },
        createdAt: past,
        expiresAt: new Date(past.getTime() + 24 * hour),
      });
    const response = await post("create", { token: aliceToken, key, body: { name: "new" } });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ name: "new" });
    const [row] = await testDatabase()
      .select()
      .from(idempotencyKeys)
      .where(eq(idempotencyKeys.key, key));
    expect(row).toMatchObject({ state: "completed", responseStatus: 201 });
    expect(row?.expiresAt.getTime()).toBeGreaterThan(Date.now() + 23 * hour);
  });

  it("[ADR-007 r12] @Public routes pass through without a key row", async () => {
    const key = randomUUID();
    await post("open", { key });
    await post("open", { key });
    expect(effects.open).toBe(2);
  });

  it("[ADR-019 r1] an anonymous POST with a key is still refused by the session guard", async () => {
    const response = await post("create", { key: randomUUID() });
    expect(response.status).toBe(401);
  });
});
