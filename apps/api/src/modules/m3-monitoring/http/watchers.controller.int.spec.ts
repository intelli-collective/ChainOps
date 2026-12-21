import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { seedRuleTarget } from "../../../../test/support/m3/alert-rules.js";
import { demoWatcherId, demoWatchersStep } from "../../../../test/support/m3/demo-watchers.js";
import {
  RulesHttpTestModule,
  httpRuleTokens,
  seedHttpSessions,
  seedRuleHttpSessions,
} from "../../../../test/support/m3/rules-http.module.js";
import { fx } from "../../../../test/support/fixtures/index.js";

let app: INestApplication;
let database: Awaited<ReturnType<typeof startTestDatabase>>;
let origin: string;
const tokens = {
  ...httpRuleTokens,
  owner: Buffer.alloc(32, 38).toString("base64url"),
  developer: Buffer.alloc(32, 39).toString("base64url"),
};
const path = `/api/v1/projects/${fx.project.chainVault.id}/watchers/${demoWatcherId}`;
function request(url: string, token: string, method: "GET" | "POST" = "POST") {
  return fetch(`${origin}${url}`, {
    method,
    headers: {
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      ...(token ? { cookie: `chainops_session=${token}` } : {}),
    },
  });
}
const db = () => app.get(DatabaseService);
async function jobs(name: string) {
  const result = await db().withTransaction((tx) =>
    tx.execute<{ data: Record<string, unknown>; singleton_key: string | null }>(
      sql`select data, singleton_key from pgboss.job where name = ${name}`,
    ),
  );
  return result.rows;
}
async function watcherRow() {
  const result = await db().withTransaction((tx) =>
    tx.execute<{ state: string; pause_reason: string | null }>(
      sql`select state, pause_reason from monitor.watchers where id = ${demoWatcherId}`,
    ),
  );
  return result.rows[0];
}

beforeAll(async () => {
  database = await startTestDatabase();
  vi.stubEnv("DATABASE_URL", database.databaseUrl);
  vi.stubEnv("CHAINOPS_EMAIL_VERIFICATION", "off");
  app = await NestFactory.create(RulesHttpTestModule, { logger: false, abortOnError: false });
  await db().withTransaction(async (tx) => {
    await seedRuleTarget(tx);
    await demoWatchersStep.insert(tx);
    await seedRuleHttpSessions(tx);
    await seedHttpSessions(tx, [
      [tokens.owner, fx.user.owner.id],
      [tokens.developer, fx.user.developer.id],
    ]);
  });
  app.setGlobalPrefix("api/v1");
  await app.listen(0, "127.0.0.1");
  origin = await app.getUrl();
  await app.get(QueueService).start();
}, 120_000);
afterAll(async () => {
  try {
    await app?.close();
  } finally {
    await database?.stop();
    vi.unstubAllEnvs();
  }
});
beforeEach(async () => {
  await db().withTransaction(async (tx) => {
    await tx.execute(
      sql`update platform.projects set archived_at=null,archived_by_user_id=null where id=${fx.project.chainVault.id}`,
    );
    await tx.execute(
      sql`update monitor.watchers set state='paused', pause_reason='user' where id=${demoWatcherId}`,
    );
    await tx.execute(
      sql`delete from pgboss.job where name in ('m3.start-watcher','m3.stop-watcher')`,
    );
  });
});

it("[#272] resume moves Paused to Starting and queues one start job, even when sent twice", async () => {
  const first = await request(`${path}/resume`, tokens.pm);
  expect(first.status).toBe(200);
  expect(await first.json()).toMatchObject({
    state: "starting",
    pauseReason: null,
    canManage: true,
  });
  const again = await request(`${path}/resume`, tokens.developer);
  expect(again.status).toBe(200);
  expect(await again.json()).toMatchObject({ state: "starting" });
  const queued = await jobs("m3.start-watcher");
  expect(queued).toHaveLength(1);
  expect(queued[0]).toMatchObject({
    singleton_key: `start:${demoWatcherId}`,
    data: {
      watcherId: demoWatcherId,
      projectId: fx.project.chainVault.id,
      cause: "user_resume",
      actor: { kind: "user", userId: fx.user.pm.id },
    },
  });
});

it("[#272] pause shows Paused at once and queues one stop job, even when sent twice", async () => {
  await request(`${path}/resume`, tokens.pm);
  const first = await request(`${path}/pause`, tokens.developer);
  expect(first.status).toBe(200);
  expect(await first.json()).toMatchObject({ state: "paused", pauseReason: "user" });
  expect((await request(`${path}/pause`, tokens.pm)).status).toBe(200);
  const queued = await jobs("m3.stop-watcher");
  expect(queued).toHaveLength(1);
  expect(queued[0]).toMatchObject({
    singleton_key: `stop:${demoWatcherId}:user`,
    data: { watcherId: demoWatcherId, reason: "user" },
  });
});

it("[#272] read-only roles see no manage right and are refused", async () => {
  const detail = await request(path, tokens.owner, "GET");
  expect(detail.status).toBe(200);
  expect(await detail.json()).toMatchObject({ canManage: false });
  for (const command of ["pause", "resume"]) {
    const refused = await request(`${path}/${command}`, tokens.owner);
    expect(refused.status).toBe(403);
  }
  expect(await watcherRow()).toMatchObject({ state: "paused", pause_reason: "user" });
  expect(await jobs("m3.start-watcher")).toHaveLength(0);
});

it("[#272] outsiders, signed-out users and foreign projects are refused", async () => {
  expect((await request(`${path}/resume`, "")).status).toBe(401);
  expect((await request(`${path}/resume`, tokens.outsider)).status).toBe(404);
  const foreign = path.replace(fx.project.chainVault.id, "019ae000-0000-7000-8000-000000000399");
  expect((await request(`${foreign}/resume`, tokens.pm)).status).toBe(404);
  const missing = path.replace(demoWatcherId, "019ae000-0000-7000-8000-000000000b99");
  expect((await request(`${missing}/pause`, tokens.pm)).status).toBe(404);
  expect(await jobs("m3.start-watcher")).toHaveLength(0);
});

it("[#272] an archived project refuses pause and resume and changes nothing", async () => {
  await db().withTransaction((tx) =>
    tx.execute(
      sql`update platform.projects set archived_at=now(),archived_by_user_id=${fx.user.pm.id} where id=${fx.project.chainVault.id}`,
    ),
  );
  for (const command of ["resume", "pause"]) {
    const refused = await request(`${path}/${command}`, tokens.pm);
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
  }
  expect(await watcherRow()).toMatchObject({ state: "paused", pause_reason: "user" });
  expect(await jobs("m3.start-watcher")).toHaveLength(0);
  expect(await jobs("m3.stop-watcher")).toHaveLength(0);
});

it("[#272] a watcher paused for Local network reset cannot be resumed", async () => {
  await db().withTransaction((tx) =>
    tx.execute(
      sql`update monitor.watchers set pause_reason='local_network_reset' where id=${demoWatcherId}`,
    ),
  );
  const refused = await request(`${path}/resume`, tokens.pm);
  expect(refused.status).toBe(409);
  expect(await refused.json()).toMatchObject({
    code: "M3_WATCHER_RESUME_NOT_ALLOWED",
    detail: "This contract no longer exists on the local chain.",
  });
  expect(await watcherRow()).toMatchObject({
    state: "paused",
    pause_reason: "local_network_reset",
  });
  expect(await jobs("m3.start-watcher")).toHaveLength(0);
});
