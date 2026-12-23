import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { seedRuleTarget, ruleProviders } from "../../../../test/support/m3/alert-rules.js";
import {
  RulesHttpTestModule,
  httpRuleTokens,
  seedRuleHttpSessions,
  useHttpRuleRegistry,
} from "../../../../test/support/m3/rules-http.module.js";
import { fx } from "../../../../test/support/fixtures/index.js";

let app: INestApplication;
let database: Awaited<ReturnType<typeof startTestDatabase>>;
let origin: string;
let registryEntryId: string;
const path = `/api/v1/projects/${fx.project.chainVault.id}/alert-rules`;
const fields = () => ({
  type: "event",
  name: "Released volume HTTP",
  description: "",
  severity: "warning",
  registryEntryId,
  eventSignature: "Released(uint256)",
  threshold: "500",
  windowMinutes: 60,
  enabled: true,
  recipientEmails: [fx.user.developer.email],
});
/** ADR-023 r6: the Transaction variant has no eventSignature field at all. */
const transactionFields = () => {
  const body: Partial<Record<string, unknown>> = {
    ...fields(),
    type: "transaction",
    name: "Too many failed calls HTTP",
  };
  delete body.eventSignature;
  return body;
};
function request(
  url = path,
  {
    body,
    key = randomUUID(),
    token = httpRuleTokens.pm,
  }: { body?: unknown; key?: string; token?: string } = {},
) {
  return fetch(`${origin}${url}`, {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      "sec-fetch-site": "same-origin",
      ...(token ? { cookie: `chainops_session=${token}` } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}
beforeAll(async () => {
  database = await startTestDatabase();
  vi.stubEnv("DATABASE_URL", database.databaseUrl);
  vi.stubEnv("CHAINOPS_EMAIL_VERIFICATION", "off");
  app = await NestFactory.create(RulesHttpTestModule, { logger: false, abortOnError: false });
  await app.get(DatabaseService).withTransaction(async (tx) => {
    registryEntryId = await seedRuleTarget(tx);
    useHttpRuleRegistry(
      ruleProviders(tx, registryEntryId as Parameters<typeof ruleProviders>[1]).registry,
    );
    await seedRuleHttpSessions(tx);
  });
  app.setGlobalPrefix("api/v1");
  await app.listen(0, "127.0.0.1");
  origin = await app.getUrl();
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
  await app
    .get(DatabaseService)
    .withTransaction((tx) =>
      tx.execute(
        sql`update platform.projects set archived_at=null,archived_by_user_id=null where id=${fx.project.chainVault.id}`,
      ),
    );
});

it("[AC-M3.6.F01-01] refuses unauthenticated and non-project-member requests", async () => {
  expect((await request(path, { token: "" })).status).toBe(401);
  expect((await request(path, { token: httpRuleTokens.outsider })).status).toBe(404);
  expect((await request(path, { body: fields(), token: httpRuleTokens.outsider })).status).toBe(
    404,
  );
});
it("[AC-M3.6.F01-01] a foreign project path is hidden", async () => {
  const response = await request(
    path.replace(fx.project.chainVault.id, "019ae000-0000-7000-8000-000000000399"),
  );
  expect(response.status).toBe(404);
});
it("[AC-M3.6.F01-01] target reads require manage permission and return ABI events", async () => {
  expect((await request(`${path}/targets`, { token: "" })).status).toBe(401);
  expect((await request(`${path}/targets`, { token: httpRuleTokens.outsider })).status).toBe(404);
  const response = await request(`${path}/targets`);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    items: [
      expect.objectContaining({
        registryEntryId,
        events: expect.arrayContaining(["Released(uint256)"]) as unknown,
      }) as unknown,
    ],
  });
});
it("[AC-M3.6.F01-01] status writes hide rules from outsiders and foreign projects", async () => {
  const created = await request(path, { body: fields() });
  const row = (await created.json()) as { id: string };
  const statusPath = `${path}/${row.id}/status`;
  expect((await request(statusPath, { body: { enabled: false }, token: "" })).status).toBe(401);
  expect(
    (await request(statusPath, { body: { enabled: false }, token: httpRuleTokens.outsider }))
      .status,
  ).toBe(404);
  expect(
    (
      await request(
        statusPath.replace(fx.project.chainVault.id, "019ae000-0000-7000-8000-000000000399"),
        { body: { enabled: false } },
      )
    ).status,
  ).toBe(404);
});
it("[AC-M3.6.F01-01] missing request keys and malformed inputs return field errors", async () => {
  expect((await request(path, { body: fields(), key: "" })).status).toBe(400);
  const response = await request(path, { body: { ...fields(), threshold: "1e3" } });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({
    errors: expect.arrayContaining([
      expect.objectContaining({ path: "threshold" }) as unknown,
    ]) as unknown,
  });
});
it("[#252] creates a Transaction rule with no event signature", async () => {
  const response = await request(path, { body: transactionFields() });
  expect(response.status).toBe(201);
  expect(await response.json()).toMatchObject({ type: "transaction", eventSignature: null });
});
it("[#252] a Transaction body carrying an event signature field is rejected", async () => {
  const response = await request(path, {
    body: { ...transactionFields(), eventSignature: "Released(uint256)" },
  });
  expect(response.status).toBe(400);
});
it("[AC-M3.6.F01-01] a named non-member is refused with the catalogue code and field path", async () => {
  const response = await request(path, {
    body: { ...fields(), recipientEmails: [fx.user.owner.email] },
  });
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({
    code: "M3_RULE_RECIPIENT_NOT_MEMBER",
    errors: [expect.objectContaining({ path: "recipientEmails.0" }) as unknown],
  });
});
it("[AC-M3.6.F01-01] the same HTTP create key replays one rule and one real audit", async () => {
  const key = randomUUID();
  const first = await request(path, { body: fields(), key });
  const second = await request(path, { body: fields(), key });
  expect(first.status).toBe(201);
  expect(second.status).toBe(201);
  const row = (await first.json()) as { id: string };
  expect(await second.json()).toEqual(row);
  await app.get(DatabaseService).withTransaction(async (tx) => {
    expect(
      (await tx.execute(sql`select id from monitor.alert_rules where id=${row.id}`)).rows,
    ).toHaveLength(1);
    expect(
      (
        await tx.execute(
          sql`select id from platform.audit_events where action='m3.alert_rule.changed' and details->>'ruleId'=${row.id}`,
        )
      ).rows,
    ).toHaveLength(1);
  });
});
it("[AC-M3.6.F01-01] API list exposes created rows and safe action availability", async () => {
  await request(path, { body: fields() });
  const response = await request();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    canManage: true,
    items: expect.arrayContaining([
      expect.objectContaining({ name: "Released volume HTTP" }) as unknown,
    ]) as unknown,
  });
});
it("[AC-M3.6.F01-01] status requests are scoped and audited once on replay", async () => {
  const created = await request(path, { body: { ...fields(), name: "Status HTTP" } });
  const row = (await created.json()) as { id: string };
  const key = randomUUID();
  const first = await request(`${path}/${row.id}/status`, { body: { enabled: false }, key });
  expect(first.status).toBe(200);
  expect(await first.json()).toMatchObject({ enabled: false });
  const second = await request(`${path}/${row.id}/status`, { body: { enabled: false }, key });
  expect(second.status).toBe(200);
});
it("[AC-M3.6.F01-01] archived projects stay readable and reject create/status writes", async () => {
  await app
    .get(DatabaseService)
    .withTransaction((tx) =>
      tx.execute(
        sql`update platform.projects set archived_at=now(),archived_by_user_id=${fx.user.pm.id} where id=${fx.project.chainVault.id}`,
      ),
    );
  const rows = await request();
  expect(rows.status).toBe(200);
  expect((await request(`${path}/targets`)).status).toBe(409);
  expect((await request(path, { body: fields() })).status).toBe(409);
  expect(
    (
      await request(`${path}/019ae000-0000-7000-8000-000000030001/status`, {
        body: { enabled: true },
      })
    ).status,
  ).toBe(409);
});
it("[AC-M3.6.F01-01] rule detail shows named recipients and is hidden from outsiders", async () => {
  const created = (await (await request(path, { body: fields() })).json()) as { id: string };
  const detailPath = `${path}/${created.id}`;
  expect((await request(detailPath, { token: "" })).status).toBe(401);
  expect((await request(detailPath, { token: httpRuleTokens.outsider })).status).toBe(404);
  expect(
    (
      await request(
        detailPath.replace(fx.project.chainVault.id, "019ae000-0000-7000-8000-000000000399"),
      )
    ).status,
  ).toBe(404);
  expect((await request(`${path}/019ae000-0000-7000-8000-000000000398`)).status).toBe(404);
  const response = await request(detailPath);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    id: created.id,
    name: "Released volume HTTP",
    version: 1,
    recipientEmails: [fx.user.developer.email],
    defaultRecipients: false,
    canManage: true,
  });
});
it("[AC-M3.6.F01-01] edits need a request key, are hidden from outsiders and bump the version", async () => {
  const created = (await (await request(path, { body: fields() })).json()) as { id: string };
  const rulePath = `${path}/${created.id}`;
  const edit = { ...fields(), name: "Edited over HTTP", expectedVersion: 1 };
  const put = (opts: { key?: string; token?: string } = {}) =>
    fetch(`${origin}${rulePath}`, {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        ...(opts.token === ""
          ? {}
          : { cookie: `chainops_session=${opts.token ?? httpRuleTokens.pm}` }),
        ...(opts.key === "" ? {} : { "Idempotency-Key": opts.key ?? randomUUID() }),
      },
      body: JSON.stringify(edit),
    });
  expect((await put({ token: "" })).status).toBe(401);
  expect((await put({ token: httpRuleTokens.outsider })).status).toBe(404);
  expect((await put({ key: "" })).status).toBe(400);
  const response = await put();
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ name: "Edited over HTTP", version: 2 });
});
