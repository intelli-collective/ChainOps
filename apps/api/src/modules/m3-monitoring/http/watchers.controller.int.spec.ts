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
  useHttpRuleRegistry,
} from "../../../../test/support/m3/rules-http.module.js";
import { RegistryReadStandIn } from "../../../../test/support/stand-ins/m2/registry-read.stand-in.js";
import {
  confirmedReleaseEvidence,
  freshRegistryEntryId,
  freshReleaseEvidence,
  resetRegistryEntryId,
  resetReleaseEvidence,
  seedFreshRegistryEntry,
} from "../../../../test/support/m3/demo-watcher-registration.js";
import { fx } from "../../../../test/support/fixtures/index.js";

let app: INestApplication;
let database: Awaited<ReturnType<typeof startTestDatabase>>;
let origin: string;
const tokens = {
  ...httpRuleTokens,
  owner: Buffer.alloc(32, 38).toString("base64url"),
  developer: Buffer.alloc(32, 39).toString("base64url"),
};
const basePath = `/api/v1/projects/${fx.project.chainVault.id}/watchers`;
const path = `${basePath}/${demoWatcherId}`;
function request(
  url: string,
  token: string,
  method: "GET" | "POST" | "DELETE" = "POST",
  body?: unknown,
) {
  return fetch(`${origin}${url}`, {
    method,
    headers: {
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      ...(token ? { cookie: `chainops_session=${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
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
async function watcherRow(id: string = demoWatcherId) {
  const result = await db().withTransaction((tx) =>
    tx.execute<{
      state: string;
      pause_reason: string | null;
      removed_at: Date | null;
      registry_entry_id: string;
    }>(
      sql`select state, pause_reason, removed_at, registry_entry_id from monitor.watchers where id = ${id}`,
    ),
  );
  return result.rows[0];
}
beforeAll(async () => {
  database = await startTestDatabase();
  vi.stubEnv("DATABASE_URL", database.databaseUrl);
  vi.stubEnv("CHAINOPS_EMAIL_VERIFICATION", "off");
  app = await NestFactory.create(RulesHttpTestModule, { logger: false, abortOnError: false });
  const confirmedRegistryEntryId = await db().withTransaction(async (tx) => {
    const registryEntryId = await seedRuleTarget(tx);
    await demoWatchersStep.insert(tx);
    await seedFreshRegistryEntry(tx);
    await seedRuleHttpSessions(tx);
    await seedHttpSessions(tx, [
      [tokens.owner, fx.user.owner.id],
      [tokens.developer, fx.user.developer.id],
    ]);
    return registryEntryId;
  });
  useHttpRuleRegistry(
    new RegistryReadStandIn({
      entries: [
        {
          projectId: fx.project.chainVault.id,
          evidence: confirmedReleaseEvidence(confirmedRegistryEntryId),
        },
        { projectId: fx.project.chainVault.id, evidence: freshReleaseEvidence() },
        { projectId: fx.project.chainVault.id, evidence: resetReleaseEvidence() },
      ],
    }),
  );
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
      sql`update monitor.watchers set state='paused', pause_reason='user', removed_at=null, removed_by_user_id=null where id=${demoWatcherId}`,
    );
    await tx.execute(
      sql`delete from monitor.watcher_subscriptions where watcher_id in (select id from monitor.watchers where registry_entry_id=${freshRegistryEntryId})`,
    );
    await tx.execute(
      sql`delete from monitor.watcher_contexts where watcher_id in (select id from monitor.watchers where registry_entry_id=${freshRegistryEntryId})`,
    );
    await tx.execute(
      sql`delete from monitor.watchers where registry_entry_id=${freshRegistryEntryId}`,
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
  const list = await request(basePath, tokens.owner, "GET");
  expect(await list.json()).toMatchObject({ canManage: false });
  expect(await (await request(basePath, tokens.pm, "GET")).json()).toMatchObject({
    canManage: true,
  });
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

it("[#288] Add Contract creates a watcher and queues one start job", async () => {
  const added = await request(basePath, tokens.pm, "POST", {
    registryEntryId: freshRegistryEntryId,
  });
  expect(added.status).toBe(201);
  const body = (await added.json()) as { id: string };
  expect(body).toMatchObject({
    registryEntryId: freshRegistryEntryId,
    state: "starting",
    pauseReason: null,
    canManage: true,
  });
  const queued = await jobs("m3.start-watcher");
  expect(queued).toHaveLength(1);
  expect(queued[0]).toMatchObject({
    singleton_key: `start:${body.id}`,
    data: { watcherId: body.id, projectId: fx.project.chainVault.id, cause: "manual_add" },
  });
  const list = await request(basePath, tokens.pm, "GET");
  expect(await list.json()).toMatchObject({
    items: expect.arrayContaining([expect.objectContaining({ id: body.id }) as unknown]) as unknown,
  });
});

it("[#288] Add Contract for an already-watched entry returns it unchanged, no new job", async () => {
  const before = await watcherRow();
  const added = await request(basePath, tokens.pm, "POST", {
    registryEntryId: before!.registry_entry_id,
  });
  expect(added.status).toBe(201);
  expect(await added.json()).toMatchObject({
    id: demoWatcherId,
    state: "paused",
    pauseReason: "user",
  });
  expect(await jobs("m3.start-watcher")).toHaveLength(0);
});

it("[#288] Add Contract for a non-active registry entry is refused", async () => {
  const refused = await request(basePath, tokens.pm, "POST", {
    registryEntryId: resetRegistryEntryId,
  });
  expect(refused.status).toBe(409);
  expect(await refused.json()).toMatchObject({
    code: "M3_REGISTRY_ENTRY_NOT_WATCHABLE",
    detail: "This entry was reset and can't be watched.",
  });
});

it("[#288] Remove stops a running watcher, queues one stop job, and hides it", async () => {
  await db().withTransaction((tx) =>
    tx.execute(
      sql`update monitor.watchers set state='starting', pause_reason=null where id=${demoWatcherId}`,
    ),
  );
  const removed = await request(path, tokens.pm, "DELETE");
  expect(removed.status).toBe(204);
  const row = await watcherRow();
  expect(row).toMatchObject({ state: "paused", pause_reason: "user" });
  expect(row!.removed_at).not.toBeNull();
  const queued = await jobs("m3.stop-watcher");
  expect(queued).toHaveLength(1);
  expect(queued[0]).toMatchObject({ singleton_key: `stop:${demoWatcherId}:user` });
  expect((await request(path, tokens.pm, "GET")).status).toBe(404);
  const list = await request(basePath, tokens.pm, "GET");
  expect(await list.json()).toMatchObject({ items: [] });
});

it("[#288] Remove on an already-paused watcher skips a redundant stop job but still hides it, idempotently", async () => {
  const first = await request(path, tokens.pm, "DELETE");
  expect(first.status).toBe(204);
  expect(await jobs("m3.stop-watcher")).toHaveLength(0);
  expect((await watcherRow())!.removed_at).not.toBeNull();
  const second = await request(path, tokens.pm, "DELETE");
  expect(second.status).toBe(204);
  expect(await jobs("m3.stop-watcher")).toHaveLength(0);
});

it("[#288] Add Contract reactivates a Removed watcher and queues one start job", async () => {
  expect((await request(path, tokens.pm, "DELETE")).status).toBe(204);
  const before = await watcherRow();
  const added = await request(basePath, tokens.pm, "POST", {
    registryEntryId: before!.registry_entry_id,
  });
  expect(added.status).toBe(201);
  expect(await added.json()).toMatchObject({
    id: demoWatcherId,
    state: "starting",
    pauseReason: null,
  });
  expect((await watcherRow())!.removed_at).toBeNull();
  const queued = await jobs("m3.start-watcher");
  expect(queued).toHaveLength(1);
  expect(queued[0]).toMatchObject({ singleton_key: `start:${demoWatcherId}` });
  expect((await request(path, tokens.pm, "GET")).status).toBe(200);
});

it("[#288] Add Contract and Remove are refused for roles without watcher.manage", async () => {
  const added = await request(basePath, tokens.owner, "POST", {
    registryEntryId: freshRegistryEntryId,
  });
  expect(added.status).toBe(403);
  const removed = await request(path, tokens.owner, "DELETE");
  expect(removed.status).toBe(403);
  expect(await jobs("m3.start-watcher")).toHaveLength(0);
  expect(await watcherRow()).toMatchObject({ state: "paused", pause_reason: "user" });
});

it("[#288] outsiders and signed-out users are refused for Add Contract and Remove", async () => {
  expect(
    (await request(basePath, "", "POST", { registryEntryId: freshRegistryEntryId })).status,
  ).toBe(401);
  expect(
    (await request(basePath, tokens.outsider, "POST", { registryEntryId: freshRegistryEntryId }))
      .status,
  ).toBe(404);
  expect((await request(path, "", "DELETE")).status).toBe(401);
  expect((await request(path, tokens.outsider, "DELETE")).status).toBe(404);
});

it("[#288] an archived project refuses Add Contract and Remove", async () => {
  await db().withTransaction((tx) =>
    tx.execute(
      sql`update platform.projects set archived_at=now(),archived_by_user_id=${fx.user.pm.id} where id=${fx.project.chainVault.id}`,
    ),
  );
  const added = await request(basePath, tokens.pm, "POST", {
    registryEntryId: freshRegistryEntryId,
  });
  expect(added.status).toBe(409);
  expect(await added.json()).toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
  const removed = await request(path, tokens.pm, "DELETE");
  expect(removed.status).toBe(409);
  expect(await removed.json()).toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
});

it("[#288] the Add Contract picker lists active Registry entries and requires manage permission", async () => {
  const targetsPath = `${basePath}/targets`;
  expect((await request(targetsPath, "", "GET")).status).toBe(401);
  expect((await request(targetsPath, tokens.outsider, "GET")).status).toBe(404);
  expect((await request(targetsPath, tokens.owner, "GET")).status).toBe(403);
  const response = await request(targetsPath, tokens.pm, "GET");
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    items: expect.arrayContaining([
      expect.objectContaining({
        registryEntryId: freshRegistryEntryId,
        network: "local_hardhat",
      }) as unknown,
    ]) as unknown,
  });
});
