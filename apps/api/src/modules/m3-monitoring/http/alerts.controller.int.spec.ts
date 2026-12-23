import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { AlertsHttpTestModule } from "../../../../test/support/m3/alerts-http.module.js";
import { seedWatcherTarget } from "../../../../test/support/m3/watchers.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import type { EvaluationRule } from "../application/alert-rule-source.js";
import { AlertsRepository } from "../infra/alerts.repository.js";
import { alertRules } from "../infra/tables/alert-rules.table.js";
import type { alertDetail } from "./alerts.schema.js";
import type { z } from "zod";
let app: INestApplication, database: Awaited<ReturnType<typeof startTestDatabase>>, origin: string;
let memberCookie: string, outsiderCookie: string, ownerCookie: string, devCookie: string;
let alertId: string;
let evaluationRule: EvaluationRule;
const path = `/api/v1/projects/${fx.project.chainVault.id}/alerts`;
beforeAll(async () => {
  database = await startTestDatabase();
  vi.stubEnv("DATABASE_URL", database.databaseUrl);
  vi.stubEnv("CHAINOPS_EMAIL_VERIFICATION", "off");
  app = await NestFactory.create(AlertsHttpTestModule, { logger: false, abortOnError: false });
  await app.get(DatabaseService).withTransaction(async (tx) => {
    const target = await seedWatcherTarget(tx);
    memberCookie = await approvalFixtureCookie(app, tx, fx.user.pm.id);
    outsiderCookie = await approvalFixtureCookie(app, tx, fx.user.member.id);
    ownerCookie = await approvalFixtureCookie(app, tx, fx.user.owner.id);
    devCookie = await approvalFixtureCookie(app, tx, fx.user.developer.id);
    const [rule] = await tx
      .insert(alertRules)
      .values({
        projectId: target.projectId,
        registryEntryId: target.entry.id,
        artifactId: target.artifactId,
        name: "HTTP event volume",
        severity: "warning",
        contractName: "Escrow",
        contractAddress: target.entry.address,
        eventSignature: "Released(uint256)",
        threshold: 1n,
        windowMinutes: 60,
        enabled: true,
        defaultRecipients: true,
        createdByUserId: fx.user.pm.id,
      })
      .returning();
    evaluationRule = {
      id: rule!.id,
      projectId: target.projectId,
      registryEntryId: target.entry.id,
      version: 1,
      name: "HTTP event volume",
      contractName: "Escrow",
      contractAddress: target.entry.address,
      severity: "warning",
      type: "event",
      eventSignature: "Released(uint256)",
      threshold: 1n,
      windowMinutes: 60,
      enabled: true,
      recipientUserIds: [],
    };
    const row = await new AlertsRepository().createInTx(
      tx,
      evaluationRule,
      new Date("2026-12-20T10:00:00Z"),
    );
    alertId = row.id;
  });
  // As in main.ts: reopen publishes its notification job in the command transaction.
  await app.get(QueueService).start();
  app.setGlobalPrefix("api/v1");
  await app.listen(0, "127.0.0.1");
  origin = await app.getUrl();
}, 120000);
afterAll(async () => {
  try {
    await app?.close();
  } finally {
    await database?.stop();
    vi.unstubAllEnvs();
  }
});
const request = (url = path, cookie = memberCookie, headers: Record<string, string> = {}) =>
  fetch(origin + url, { headers: { cookie, ...headers } });
it("[AC-M3.7.F01-01] both alert read routes reject unauthenticated and outsider requests", async () => {
  for (const url of [path, `${path}/${alertId}`]) {
    expect((await request(url, "")).status).toBe(401);
    const response = await request(url, outsiderCookie);
    expect(response.status).toBe(404);
    expect(JSON.stringify(await response.json())).not.toContain("HTTP event volume");
  }
});
it("[AC-M3.7.F01-01] both routes hide a foreign project and detail identity", async () => {
  const foreign = path.replace(fx.project.chainVault.id, "019ae000-0000-7000-8000-000000000399");
  expect((await request(foreign)).status).toBe(404);
  expect((await request(`${foreign}/${alertId}`)).status).toBe(404);
});
it("[AC-M3.7.F01-01] alert reads use strict input validation", async () => {
  for (const suffix of [
    "?limit=101",
    "?state=unknown",
    "?cursor=invalid",
    "?unexpected=true",
    "/invalid",
  ])
    expect((await request(path + suffix)).status).toBe(400);
});
it("[AC-M3.7.F01-01] list and detail return exact values with conditional polling", async () => {
  const list = await request();
  expect(list.status).toBe(200);
  expect(await list.json()).toMatchObject({
    items: [{ id: alertId, occurrences: "1" }],
    nextCursor: null,
  });
  const tag = list.headers.get("etag");
  expect(tag).toBeTruthy();
  expect((await request(path, memberCookie, { "if-none-match": tag! })).status).toBe(304);
  const detail = await request(`${path}/${alertId}`);
  expect(detail.status).toBe(200);
  expect(await detail.json()).toMatchObject({ id: alertId, windows: [], windowsLimited: false });
});
it("[AC-M3.7.F01-01] archived project alert evidence remains readable on both routes", async () => {
  await app
    .get(DatabaseService)
    .withTransaction((tx) =>
      tx.execute(
        sql`update platform.projects set archived_at=now() where id=${fx.project.chainVault.id}`,
      ),
    );
  try {
    expect((await request()).status).toBe(200);
    expect((await request(`${path}/${alertId}`)).status).toBe(200);
  } finally {
    await app
      .get(DatabaseService)
      .withTransaction((tx) =>
        tx.execute(
          sql`update platform.projects set archived_at=null where id=${fx.project.chainVault.id}`,
        ),
      );
  }
});

const post = (command: string, body: unknown, cookie = memberCookie, id = alertId) =>
  fetch(`${origin}${path}/${id}/${command}`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json", "sec-fetch-site": "same-origin" },
    body: JSON.stringify(body),
  });
it("[AC-M3.7.F03-02] command routes require alert.handle and strict bodies", async () => {
  const body = { expectedState: "open" };
  expect((await post("acknowledge", body, "")).status).toBe(401);
  expect((await post("acknowledge", body, outsiderCookie)).status).toBe(404);
  expect((await post("acknowledge", body, ownerCookie)).status).toBe(403);
  for (const bad of [
    {},
    { expectedState: "reopened" },
    { expectedState: "open", note: "x".repeat(1001) },
    { expectedState: "open", extra: true },
  ])
    expect((await post("acknowledge", bad)).status).toBe(400);
  expect((await request(`${path}/${alertId}`)).status).toBe(200);
  expect(await (await request(`${path}/${alertId}`)).json()).toMatchObject({ state: "open" });
});
it("[AC-M3.7.F03-03] acknowledge, resolve with a note, then reopen over HTTP", async () => {
  const acknowledged = await post("acknowledge", { expectedState: "open" }, devCookie);
  expect(acknowledged.status).toBe(200);
  expect(await acknowledged.json()).toMatchObject({ id: alertId, state: "acknowledged" });
  const notAllowed = await post("reopen", { expectedState: "acknowledged" });
  expect(notAllowed.status).toBe(409);
  expect(await notAllowed.json()).toMatchObject({ code: "M3_ALERT_TRANSITION_NOT_ALLOWED" });
  // Someone who still sees Open acts after the acknowledgement: stale.
  const stale = await post("resolve", { expectedState: "open" });
  expect(stale.status).toBe(409);
  expect(await stale.json()).toMatchObject({ code: "M3_ALERT_STALE" });
  const resolved = await post("resolve", { expectedState: "acknowledged", note: "Fixed." });
  expect(await resolved.json()).toMatchObject({ state: "resolved" });
  const reopened = await post("reopen", { expectedState: "resolved" });
  expect(reopened.status).toBe(200);
  const detail = (await reopened.json()) as z.infer<typeof alertDetail>;
  expect(detail).toMatchObject({
    state: "open",
    allowedCommands: ["acknowledge", "resolve"],
    historyLimited: false,
  });
  // Newest first; who did each step is shown by name, never by email.
  expect(detail.history.map((h) => [h.fromState, h.toState, h.actorDisplayName, h.note])).toEqual([
    ["resolved", "open", fx.user.pm.displayName, null],
    ["acknowledged", "resolved", fx.user.pm.displayName, "Fixed."],
    ["open", "acknowledged", fx.user.developer.displayName, null],
  ]);
  expect(JSON.stringify(detail)).not.toContain(fx.user.pm.email);
});
it("[AC-M3.7.F03-02] an archived project refuses alert commands", async () => {
  const db = app.get(DatabaseService);
  await db.withTransaction((tx) =>
    tx.execute(
      sql`update platform.projects set archived_at=now(), archived_by_user_id=${fx.user.pm.id} where id=${fx.project.chainVault.id}`,
    ),
  );
  try {
    const refused = await post("acknowledge", { expectedState: "open" });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
    expect(await (await request(`${path}/${alertId}`)).json()).toMatchObject({
      allowedCommands: [],
    });
  } finally {
    await db.withTransaction((tx) =>
      tx.execute(
        sql`update platform.projects set archived_at=null, archived_by_user_id=null where id=${fx.project.chainVault.id}`,
      ),
    );
  }
});
it("[AC-M3.7.F03-02] two reopens of the same rule at once: one wins, the other is refused", async () => {
  // The first alert is Open after the tests above; resolve it and a newer alert of the same rule.
  await post("resolve", { expectedState: "open" });
  const newer = await app
    .get(DatabaseService)
    .withTransaction((tx) =>
      new AlertsRepository().createInTx(tx, evaluationRule, new Date("2026-12-20T12:00:00Z")),
    );
  expect((await post("resolve", { expectedState: "open" }, memberCookie, newer.id)).status).toBe(
    200,
  );
  const results = await Promise.all([
    post("reopen", { expectedState: "resolved" }, memberCookie, alertId),
    post("reopen", { expectedState: "resolved" }, devCookie, newer.id),
  ]);
  // Both lock the rule first, so the second waits and then sees the first one's open alert.
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  const loser = results.find((r) => r.status === 409)!;
  expect(await loser.json()).toMatchObject({ code: "M3_ALERT_TRANSITION_NOT_ALLOWED" });
  // The refused alert no longer offers Reopen while the other one is unresolved.
  const loserId = results[0].status === 409 ? alertId : newer.id;
  expect(await (await request(`${path}/${loserId}`)).json()).toMatchObject({
    state: "resolved",
    allowedCommands: [],
  });
});
