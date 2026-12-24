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
import { WatchersRepository } from "../infra/watchers.repository.js";
import { WatcherFailuresRepository } from "../infra/watcher-failures.repository.js";
let app: INestApplication, database: Awaited<ReturnType<typeof startTestDatabase>>, origin: string;
let memberCookie: string, outsiderCookie: string, failureId: string;
const path = `/api/v1/projects/${fx.project.chainVault.id}/failures`;
beforeAll(async () => {
  database = await startTestDatabase();
  vi.stubEnv("DATABASE_URL", database.databaseUrl);
  vi.stubEnv("CHAINOPS_EMAIL_VERIFICATION", "off");
  app = await NestFactory.create(AlertsHttpTestModule, { logger: false, abortOnError: false });
  await app.get(DatabaseService).withTransaction(async (tx) => {
    const target = await seedWatcherTarget(tx);
    memberCookie = await approvalFixtureCookie(app, tx, fx.user.pm.id);
    outsiderCookie = await approvalFixtureCookie(app, tx, fx.user.member.id);
    const watcher = await new WatchersRepository().createInTx(
      tx,
      {
        projectId: target.projectId,
        registryEntryId: target.entry.id,
        environmentId: target.environment.id,
        chainId: 11155111n,
        contractAddress: target.entry.address,
        startBlock: 10n,
        confirmations: 2,
        pollIntervalMs: 2000,
        lagThresholdBlocks: 10,
      },
      {
        organizationId: fx.org.chainOpsTeam.id,
        artifactId: target.artifactId,
        contractName: "Escrow",
      },
      ["Released(uint256)"],
    );
    if (!watcher) throw new Error("Fixture watcher missing");
    const failedAt = new Date("2026-12-20T10:00:00Z");
    const row = await new WatcherFailuresRepository().createInTx(
      tx,
      target.projectId,
      watcher.id,
      "M1_RPC_ERROR",
      failedAt,
      null,
    );
    failureId = row.id;
  });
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
it("[AC-M3.5.F01-01] both failure read routes reject unauthenticated and outsider requests", async () => {
  for (const url of [path, `${path}/${failureId}`]) {
    expect((await request(url, "")).status).toBe(401);
    const response = await request(url, outsiderCookie);
    expect(response.status).toBe(404);
    expect(JSON.stringify(await response.json())).not.toContain("M1_RPC_ERROR");
  }
});
it("[AC-M3.5.F01-01] both routes hide a foreign project and detail identity", async () => {
  const foreign = path.replace(fx.project.chainVault.id, "019ae000-0000-7000-8000-000000000399");
  expect((await request(foreign)).status).toBe(404);
  expect((await request(`${foreign}/${failureId}`)).status).toBe(404);
});
it("[AC-M3.5.F01-01] failure reads use strict input validation", async () => {
  for (const suffix of ["?limit=101", "?cursor=invalid", "?unexpected=true", "/invalid"])
    expect((await request(path + suffix)).status).toBe(400);
});
it("[AC-M3.5.F01-01] a missing failure is reported as not found", async () => {
  expect((await request(`${path}/019ae000-0000-7000-8000-000000000398`)).status).toBe(404);
});
it("[AC-M3.5.F01-01] list and detail return exact values with conditional polling", async () => {
  const list = await request();
  expect(list.status).toBe(200);
  expect(await list.json()).toMatchObject({
    items: [{ id: failureId, type: "M1_RPC_ERROR", status: "error", retryCount: "0" }],
    nextCursor: null,
  });
  const tag = list.headers.get("etag");
  expect(tag).toBeTruthy();
  expect((await request(path, memberCookie, { "if-none-match": tag! })).status).toBe(304);
  const detail = await request(`${path}/${failureId}`);
  expect(detail.status).toBe(200);
  expect(await detail.json()).toMatchObject({ id: failureId, status: "error", recoveredAt: null });
});
it("[AC-M3.5.F01-01] archived project failure evidence remains readable on both routes", async () => {
  await app
    .get(DatabaseService)
    .withTransaction((tx) =>
      tx.execute(
        sql`update platform.projects set archived_at=now() where id=${fx.project.chainVault.id}`,
      ),
    );
  try {
    expect((await request()).status).toBe(200);
    expect((await request(`${path}/${failureId}`)).status).toBe(200);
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
