// The wizard's create call on the configured API: real M1, M4 and M5 in one transaction (C-031,
// ADR-024 rule 6, #156). Only GitHub is stubbed. Lives beside app-wiring.int.spec.ts because it
// spans modules.
import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import type { ExecuteRunPayload, m5 } from "@chainops/contracts";
import { m5 as m5Tokens } from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../test/support/db/global-setup.js";
import { fx } from "../test/support/fixtures/index.js";
import { seedTenancy } from "../test/support/m5/permission-real.js";
import { createApi } from "./main.js";
import { InstallationTokenService } from "./modules/m1-pipeline/application/installation-token.service.js";
import { FetchGitHubRepositoriesClient } from "./modules/m1-pipeline/application/repositories.service.js";
import { githubInstallations } from "./modules/m1-pipeline/infra/tables/github-installations.table.js";
import { hashPassword } from "./modules/m5-platform/application/password-hashing.js";
import { users } from "./modules/m5-platform/infra/tables/users.table.js";
import { DatabaseService } from "./platform/db/database.service.js";
import { QueueService } from "./platform/queue/queue.service.js";

// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const ORG = fx.org.chainOpsTeam.id;

describe("POST /orgs/{slug}/projects with the real modules", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication | undefined;
  let db: DatabaseService;
  let base: string;
  let cookie: string;

  const headers = () => ({
    "content-type": "application/json",
    "sec-fetch-site": "same-origin",
    cookie,
  });
  const create = (name: string, repositoryId: string) =>
    fetch(`${base}/orgs/chainops-team/projects`, {
      method: "POST",
      headers: { ...headers(), "idempotency-key": randomUUID() },
      body: JSON.stringify({
        name,
        repositoryId,
        pipelineConfig: { nodeVersion: "24", settings: {} },
      }),
    });
  const repositoryId = async (fullName: string) => {
    const response = await fetch(`${base}/orgs/${ORG}/github/repositories`, { headers: headers() });
    expect(response.status).toBe(200);
    const { repositories } = (await response.json()) as {
      repositories: { repositoryId: string; fullName: string }[];
    };
    return repositories.find((r) => r.fullName === fullName)?.repositoryId ?? "";
  };
  /** Every table a creation writes, plus the queued jobs. */
  const rowCounts = async () => {
    const { rows } = await db.db.execute<Record<string, number>>(sql`
      SELECT (SELECT count(*)::int FROM platform.projects) AS projects,
             (SELECT count(*)::int FROM platform.project_members) AS members,
             (SELECT count(*)::int FROM platform.audit_events) AS audits,
             (SELECT count(*)::int FROM pipeline.repositories) AS repositories,
             (SELECT count(*)::int FROM pipeline.granted_repositories) AS granted,
             (SELECT count(*)::int FROM pipeline.pipeline_configs) AS configs,
             (SELECT count(*)::int FROM pipeline.pipeline_runs) AS runs,
             (SELECT count(*)::int FROM governance.policy_versions) AS policies,
             (SELECT count(*)::int FROM pgboss.job WHERE name = 'm1.execute-run') AS jobs
    `);
    return rows[0]!;
  };

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    vi.stubEnv("CHAINOPS_COOKIE_SECURE", "auto");
    vi.spyOn(InstallationTokenService.prototype, "getApiToken").mockResolvedValue({
      token: "<TOKEN>",
      expiresAt: "2026-12-13T22:00:00Z",
    });
    vi.spyOn(
      FetchGitHubRepositoriesClient.prototype,
      "listInstallationRepositories",
    ).mockResolvedValue(
      ["sample", "rollback", "race"]
        .map((name, i) => ({
          githubRepoId: BigInt(i + 1),
          fullName: `acme/${name}`,
          defaultBranch: "main",
        }))
        .concat({ githubRepoId: 9n, fullName: "acme/no-main", defaultBranch: "master" }),
    );
    vi.spyOn(FetchGitHubRepositoriesClient.prototype, "hasBranch").mockImplementation(
      (_token, fullName) => Promise.resolve(fullName !== "acme/no-main"),
    );

    app = await createApi();
    db = app.get(DatabaseService);
    await app.get(QueueService).start();
    const passwordHash = await hashPassword(PASSWORD);
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await tx
        .update(users)
        .set({ passwordHash, emailVerifiedAt: new Date() })
        .where(eq(users.id, fx.user.owner.id));
      await tx.insert(githubInstallations).values({
        organizationId: ORG,
        githubInstallationId: 7001n,
        githubAccountLogin: "acme",
        repoAccess: "selected",
        connectedByUserId: fx.user.owner.id,
      });
    });
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    const signIn = await fetch(`${base}/auth/sign-in`, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify({ email: fx.user.owner.email, password: PASSWORD }),
    });
    expect(signIn.status).toBe(200);
    cookie = signIn.headers.get("set-cookie")?.split(";")[0] ?? "";
  });

  const auditSpies: { mockRestore(): void }[] = [];
  afterEach(() => {
    for (const spy of auditSpies.splice(0)) spy.mockRestore();
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      await database?.stop();
    }
  });

  it("[#156] creates the project with Run #1 in its list", async () => {
    const before = await rowCounts();
    const response = await create("Sample", await repositoryId("acme/sample"));
    expect(response.status).toBe(201);
    const created = (await response.json()) as { projectId: string; firstRunNumber: number };
    expect(created.firstRunNumber).toBe(1);

    const runs = await fetch(`${base}/projects/${created.projectId}/runs`, { headers: headers() });
    expect(runs.status).toBe(200);
    expect(((await runs.json()) as { items: unknown[] }).items).toMatchObject([
      { runNumber: 1, status: "queued", trigger: "manual", branch: "main" },
    ]);
    expect(await rowCounts()).toEqual({
      projects: before.projects! + 1,
      members: before.members! + 1,
      audits: before.audits! + 2,
      repositories: before.repositories! + 1,
      granted: 3,
      configs: before.configs! + 1,
      runs: before.runs! + 1,
      policies: before.policies! + 1,
      jobs: before.jobs! + 1,
    });

    // The worker's first step must accept the queued job, or Run #1 would stay queued forever.
    const { rows } = await db.db.execute<{ data: ExecuteRunPayload }>(sql`
      SELECT data FROM pgboss.job
      WHERE name = 'm1.execute-run' AND data->>'projectId' = ${created.projectId}
    `);
    expect(rows).toHaveLength(1);
    const permissions = app!.get<m5.PermissionService>(m5Tokens.PERMISSION_SERVICE);
    await expect(permissions.forJob(rows[0]!.data, "system.run.execute")).resolves.toMatchObject({
      projectId: created.projectId,
      actor: { component: "m1.run-executor", onBehalfOfUserId: fx.user.owner.id },
    });
  });

  it("[#156] refuses a repository without main and creates nothing", async () => {
    const id = await repositoryId("acme/no-main");
    const before = await rowCounts();
    const response = await create("No main", id);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "M1_RELEASE_BRANCH_MISSING" });
    expect(await rowCounts()).toEqual(before);
  });

  it("[#156] a failure after Run #1 leaves no project, run, policy, audit or job", async () => {
    const id = await repositoryId("acme/rollback");
    const before = await rowCounts();
    const audit = app!.get<m5.AuditService>(m5Tokens.AUDIT_SERVICE);
    const record = audit.recordInTx.bind(audit);
    let runAudited = false;
    auditSpies.push(
      vi.spyOn(audit, "recordInTx").mockImplementation((tx, ctx, event) => {
        if (event.action === "m1.run.started_manually") runAudited = true;
        // The last step of the creation: every other row is already written.
        return event.action === "m5.project.created"
          ? Promise.reject(new Error("audit store down"))
          : record(tx, ctx, event);
      }),
    );
    expect((await create("Rollback", id)).status).toBe(500);
    expect(runAudited).toBe(true);
    expect(await rowCounts()).toEqual(before);

    auditSpies.splice(0).forEach((spy) => spy.mockRestore());
    expect((await create("Rollback", id)).status).toBe(201);
  });

  it("[#156] two people linking one repository at once: one project, one clear refusal", async () => {
    const id = await repositoryId("acme/race");
    const before = await rowCounts();
    const responses = await Promise.all([create("Race A", id), create("Race B", id)]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await responses.find((r) => r.status === 409)!.json()).toMatchObject({
      code: "M1_REPOSITORY_ALREADY_LINKED",
    });
    expect((await rowCounts()).projects).toBe(before.projects! + 1);
  });
});
