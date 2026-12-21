// The Policy Decision read (#219): permission, scope, empty and archived cases.
import type { INestApplication } from "@nestjs/common";
import { desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedGovernanceRuns,
  setGovernanceFixtureArchived,
} from "../../../../test/support/m1/governance-runs.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { policyEvaluations } from "../infra/tables/policy-evaluations.table.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";

const projectId = fx.project.chainVault.id;
const reason = "1 high severity finding: the policy blocks high findings.";

let database: Awaited<ReturnType<typeof startTestDatabase>>;
let app: INestApplication;
let db: DatabaseService;
let runs: Awaited<ReturnType<typeof seedGovernanceRuns>>;

beforeAll(async () => {
  database = await startTestDatabase();
  vi.stubEnv("DATABASE_URL", database.databaseUrl);
  vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
  app = await createApi();
  db = app.get(DatabaseService);
  runs = await db.withTransaction(seedGovernanceRuns);
  const [latest] = await db.db
    .select()
    .from(policyVersions)
    .where(eq(policyVersions.projectId, projectId))
    .orderBy(desc(policyVersions.version))
    .limit(1);
  const [version] = await db.db
    .insert(policyVersions)
    .values({
      projectId,
      version: (latest?.version ?? 0) + 1,
      rules: {
        schemaVersion: 1,
        blockOnSeverities: ["high"],
        reviewOnSeverities: ["medium"],
        extraRules: [],
      },
      reevaluatePendingRequested: false,
      createdByUserId: fx.user.developer.id,
    })
    .returning();
  if (!version) throw new Error("Expected a policy version");
  await db.db.insert(policyEvaluations).values({
    runId: runs.first.runId,
    projectId,
    policyVersionId: version.id,
    decision: "blocked",
    reasons: [reason],
    trigger: "stage",
  });
  await app.listen(0, "127.0.0.1");
});
afterAll(async () => {
  await app?.close();
  await database?.stop();
  vi.unstubAllEnvs();
});

it("[AC-M4.3.F02-04] serves the decision only to who may view the project", async () => {
  const [cookie, outsider] = await db.withTransaction(async (tx) => [
    await approvalFixtureCookie(app, tx, fx.user.developer.id),
    await approvalFixtureCookie(app, tx, fx.user.member.id),
  ]);
  const base = `${await app.getUrl()}/api/v1/projects/${projectId}/runs`;
  const get = (runId: string, session?: string) =>
    fetch(`${base}/${runId}/policy`, session ? { headers: { cookie: session } } : {});

  const found = await get(runs.first.runId, cookie);
  expect(found.status).toBe(200);
  expect(await found.json()).toMatchObject({
    evaluation: {
      decision: "blocked",
      reasons: [reason],
      blockOnSeverities: ["high"],
      requireHumanApproval: true,
    },
  });
  // Not evaluated: null, which is not the same as allowed.
  expect(await (await get(runs.next.runId, cookie)).json()).toEqual({ evaluation: null });
  expect((await get(runs.other.runId, cookie)).status).toBe(404);
  expect((await get(runs.first.runId, outsider)).status).toBe(404);
  expect((await get(runs.first.runId)).status).toBe(401);

  await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
  expect((await get(runs.first.runId, cookie)).status).toBe(200);
});
