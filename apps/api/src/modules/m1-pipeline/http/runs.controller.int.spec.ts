// HTTP tests for GET /api/v1/projects/{projectId}/runs[/{runNumber}] (T-M1-022, M1.4.F02).
import { and, eq } from "drizzle-orm";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RunLogStore } from "../infra/logs/run-log-store.fs.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { pipelineStages } from "../infra/tables/pipeline-stages.table.js";
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m4, m5, type ProjectId } from "@chainops/contracts";
import { generateKeyPairSync } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128, seedRun129 } from "../../../../test/support/m1/runs.js";
import {
  seedOtherOrganizationProject,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { requestContextProviders } from "../../../../test/support/m5/request-context.providers.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { GovernanceServiceStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import {
  AuditStandIn,
  MembersDirectoryStandIn,
  PermissionStandIn,
  NotificationStandIn,
  ProjectLifecycleStandIn,
  STAND_IN_CORRELATION_ID,
} from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import {
  GITHUB_APP_TOKEN_CLIENT,
  type GitHubAppTokenClient,
} from "../application/installation-token.service.js";
import {
  GITHUB_REPOSITORIES_CLIENT,
  type GitHubRepositoriesClient,
} from "../application/repositories.service.js";
import { PipelineHttpModule } from "../pipeline.http.module.js";
import { INSTALL_SESSION_RESOLVER } from "./github-install.controller.js";

const PROJECT_ID = fx.project.chainVault.id;
/** An existing project in a different organization (API-06). */
const OTHER_PROJECT_ID = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

// Swapped per test; the wrappers below always delegate to the current one.
let permissions = new PermissionStandIn({ allow: ["project.view"] });
const permissionService = {
  can: (...args: Parameters<m5.PermissionService["can"]>) => permissions.can(...args),
  assertCan: (...args: Parameters<m5.PermissionService["assertCan"]>) =>
    permissions.assertCan(...args),
  forJob: (...args: Parameters<m5.PermissionService["forJob"]>) => permissions.forJob(...args),
  evaluateMany: (...args: Parameters<m5.PermissionService["evaluateMany"]>) =>
    permissions.evaluateMany(...args),
} satisfies m5.PermissionService;
let sessionUserId = fx.user.developer.id;

const unusedTokenClient: GitHubAppTokenClient = {
  revokeInstallationToken: () => Promise.resolve(),
  createInstallationToken: () => Promise.reject(new Error("not used by the runs routes")),
};
const unusedReposClient: GitHubRepositoriesClient = {
  listInstallationRepositories: () => Promise.reject(new Error("not used by the runs routes")),
  hasBranch: () => Promise.resolve(false),
};

@Global()
@Module({
  providers: [
    { provide: m5.PERMISSION_SERVICE, useValue: permissionService },
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: new ProjectLifecycleStandIn() },
    { provide: m5.MEMBERS_DIRECTORY, useValue: new MembersDirectoryStandIn() },
    ...requestContextProviders(() => sessionUserId),
    { provide: m5.AUDIT_SERVICE, useValue: new AuditStandIn() },
    { provide: m5.NOTIFICATION_SERVICE, useValue: new NotificationStandIn() },
    // RunFinalizeService now lives in the shared PipelineModule (#241), so a cancelled Queued
    // run's direct finalize call needs M4's hook even in this HTTP-only test harness.
    { provide: m4.GOVERNANCE_SERVICE, useValue: new GovernanceServiceStandIn() },
    { provide: GITHUB_APP_TOKEN_CLIENT, useValue: unusedTokenClient },
    { provide: GITHUB_REPOSITORIES_CLIENT, useValue: unusedReposClient },
    {
      provide: INSTALL_SESSION_RESOLVER,
      useValue: () => ({ userId: fx.user.developer.id, sessionId: "http-session-runs" }),
    },
  ],
  exports: [
    m5.PERMISSION_SERVICE,
    m5.CALL_CONTEXT_FACTORY,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.MEMBERS_DIRECTORY,
    m5.AUDIT_SERVICE,
    m5.NOTIFICATION_SERVICE,
    m4.GOVERNANCE_SERVICE,
    GITHUB_APP_TOKEN_CLIENT,
    GITHUB_REPOSITORIES_CLIENT,
    INSTALL_SESSION_RESOLVER,
  ],
})
class RunsTestDepsModule {}

@Module({ imports: [PlatformModule.forRuntime("api"), RunsTestDepsModule, PipelineHttpModule] })
class RunsHttpTestModule {}

describe("GET /api/v1/projects/{projectId}/runs (T-M1-022)", () => {
  let storageDir: string | undefined;
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication | undefined;
  let origin: string;

  const get = (path: string) => fetch(`${origin}/api/v1/projects${path}`);

  beforeAll(async () => {
    // A private database: the seed is committed and must not reach other suites (#353).
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    storageDir = await mkdtemp(join(tmpdir(), "chainops-runs-"));
    process.env.CHAINOPS_STORAGE_DIR = storageDir;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_GITHUB_APP_ID = "12345";
    process.env.CHAINOPS_GITHUB_APP_PRIVATE_KEY = privateKey;

    app = await NestFactory.create(RunsHttpTestModule, { logger: false, abortOnError: false });
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedOtherOrganizationProject(tx, OTHER_PROJECT_ID);
      await seedRun128(tx);
      await seedRun129(tx);
    });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    origin = await app.getUrl();
  });

  beforeEach(() => {
    permissions = new PermissionStandIn({ allow: ["project.view"] });
    sessionUserId = fx.user.developer.id;
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
      if (storageDir) await rm(storageDir, { recursive: true, force: true });
    }
  });

  it("[AC-M1.4.F02] lists the project's runs newest first with a cursor", async () => {
    const first = await get(`/${PROJECT_ID}/runs?limit=1`);
    expect(first.status).toBe(200);
    const page1 = (await first.json()) as { items: { runNumber: number }[]; nextCursor: string };
    expect(page1.items.map((run) => run.runNumber)).toEqual([129]);
    expect(page1.nextCursor).toEqual(expect.any(String));

    const second = await get(
      `/${PROJECT_ID}/runs?limit=1&cursor=${encodeURIComponent(page1.nextCursor)}`,
    );
    expect(await second.json()).toMatchObject({
      items: [{ runId: m1Ids.run128, runNumber: 128, status: "finished", outcome: "passed" }],
      nextCursor: null,
    });
  });

  it("[AC-M1.4.F02] returns one run with its six stages in pipeline order", async () => {
    const response = await get(`/${PROJECT_ID}/runs/128`);

    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown> & {
      stages: { name: string; position: number }[];
    };
    expect(body).toMatchObject({ runId: m1Ids.run128, runNumber: 128, branch: "main" });
    expect(body.stages.map((stage) => [stage.position, stage.name])).toEqual([
      [1, "checkout"],
      [2, "build"],
      [3, "test"],
      [4, "slither"],
      [5, "policy"],
      [6, "cleanup"],
    ]);
    // The log location is internal (served by the logs route, not here).
    expect(JSON.stringify(body)).not.toContain("logStorageKey");
  });

  it("[AC-T-M1-022-02] another project's run is 404, even with the run number of an existing run", async () => {
    const response = await get(`/${OTHER_PROJECT_ID}/runs/128`);

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });
    expect((await get(`/${OTHER_PROJECT_ID}/runs`)).status).toBe(404);
  });

  it("[TST-09] permission denied is 404, not 403 (API-06)", async () => {
    permissions = new PermissionStandIn({ deny: { "project.view": "NOT_PROJECT_MEMBER" } });

    for (const path of [`/${PROJECT_ID}/runs`, `/${PROJECT_ID}/runs/128`]) {
      const response = await get(path);
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });
    }
    expect(permissions.checks[0]).toMatchObject({
      action: "project.view",
      resource: { type: "project", id: PROJECT_ID, projectId: PROJECT_ID },
    });
  });

  it("[TST-09] reads need only project.view, so an archived project still answers (ADR-024)", async () => {
    // Archive makes a project read-only, not hidden: M5's project.view has no lifecycle check
    // (Permission-Catalogue row 10), and these routes never call the lifecycle guard.
    permissions = new PermissionStandIn({ allow: ["project.view"] });

    expect((await get(`/${PROJECT_ID}/runs/128`)).status).toBe(200);
    expect(permissions.checks.map((check) => check.action)).toEqual(["project.view"]);
  });

  it("[S-01] a user outside the project's organization gets 404 for list and detail", async () => {
    sessionUserId = "019ae000-0000-7000-8000-0000000001fe" as typeof sessionUserId;

    expect((await get(`/${PROJECT_ID}/runs`)).status).toBe(404);
    expect((await get(`/${PROJECT_ID}/runs/128`)).status).toBe(404);
  });

  it("[#240] returns why a run ended, only on the run detail", async () => {
    const db = app!.get(DatabaseService);
    const runNumber = 240;
    const where = and(
      eq(pipelineRuns.projectId, PROJECT_ID),
      eq(pipelineRuns.runNumber, runNumber),
    );
    const endedAt = new Date();
    await db.withTransaction((tx) =>
      tx.insert(pipelineRuns).values({
        projectId: PROJECT_ID,
        runNumber,
        trigger: "manual",
        branch: "main",
        configVersionId: m1Ids.configV1,
        correlationId: STAND_IN_CORRELATION_ID,
        status: "finished",
        outcome: "execution_error",
        outcomeReason: "Worker interrupted",
        startedAt: endedAt,
        outcomeAt: endedAt,
        finishedAt: endedAt,
      }),
    );
    try {
      expect(await (await get(`/${PROJECT_ID}/runs/${runNumber}`)).json()).toMatchObject({
        outcome: "execution_error",
        outcomeReason: "Worker interrupted",
      });
      expect(await (await get(`/${PROJECT_ID}/runs/128`)).json()).toMatchObject({
        outcomeReason: null,
      });
      const list = (await (await get(`/${PROJECT_ID}/runs`)).json()) as { items: object[] };
      expect(list.items[0]).toMatchObject({ runNumber });
      expect(list.items[0]).not.toHaveProperty("outcomeReason");
    } finally {
      await db.withTransaction((tx) => tx.delete(pipelineRuns).where(where));
    }
  });

  it("[AC-M1.4.F02] returns a stage's stored log, and an empty one before there is any", async () => {
    const empty = await get(`/${PROJECT_ID}/runs/128/log?stage=checkout`);
    expect(empty.status).toBe(200);
    expect(await empty.json()).toEqual({ text: "", truncated: false });

    const db = app!.get(DatabaseService);
    const [run] = await db.withTransaction((tx) =>
      tx
        .select({ id: pipelineRuns.id })
        .from(pipelineRuns)
        .where(and(eq(pipelineRuns.projectId, PROJECT_ID), eq(pipelineRuns.runNumber, 128))),
    );
    const key = await app!
      .get(RunLogStore, { strict: false })
      .write(PROJECT_ID, run!.id, "build", "compiled\n");
    await db.withTransaction((tx) =>
      tx
        .update(pipelineStages)
        .set({ logStorageKey: key, isLogTruncated: true })
        .where(and(eq(pipelineStages.runId, run!.id), eq(pipelineStages.name, "build"))),
    );

    const response = await get(`/${PROJECT_ID}/runs/128/log?stage=build`);
    expect(await response.json()).toEqual({ text: "compiled\n", truncated: true });
  });

  it("[AC-M1.4.F02] answers 503 when a stored log cannot be read", async () => {
    const db = app!.get(DatabaseService);
    const [run] = await db.withTransaction((tx) =>
      tx
        .select({ id: pipelineRuns.id })
        .from(pipelineRuns)
        .where(and(eq(pipelineRuns.projectId, PROJECT_ID), eq(pipelineRuns.runNumber, 128))),
    );
    await db.withTransaction((tx) =>
      tx
        .update(pipelineStages)
        .set({ logStorageKey: `logs/${PROJECT_ID}/${run!.id}/test.log` })
        .where(and(eq(pipelineStages.runId, run!.id), eq(pipelineStages.name, "test"))),
    );
    expect((await get(`/${PROJECT_ID}/runs/128/log?stage=test`)).status).toBe(503);
  });

  it("[TST-09] a stage log needs project.view and the run's own project", async () => {
    expect((await get(`/${OTHER_PROJECT_ID}/runs/128/log?stage=build`)).status).toBe(404);
    expect((await get(`/${PROJECT_ID}/runs/999/log?stage=build`)).status).toBe(404);
    expect((await get(`/${PROJECT_ID}/runs/128/log?stage=deploy`)).status).toBe(400);
    expect((await get(`/${PROJECT_ID}/runs/128/log`)).status).toBe(400);
    permissions = new PermissionStandIn({ deny: { "project.view": "NOT_PROJECT_MEMBER" } });
    expect((await get(`/${PROJECT_ID}/runs/128/log?stage=build`)).status).toBe(404);
  });

  it("refuses a bad cursor, limit or run number", async () => {
    expect((await get(`/${PROJECT_ID}/runs?cursor=not-ours`)).status).toBe(400);
    expect((await get(`/${PROJECT_ID}/runs?limit=101`)).status).toBe(400);
    expect((await get(`/${PROJECT_ID}/runs?extra=1`)).status).toBe(400);
    expect((await get(`/${PROJECT_ID}/runs/abc`)).status).toBe(400);
    expect((await get(`/${PROJECT_ID}/runs/0`)).status).toBe(404);
    expect((await get(`/${PROJECT_ID}/runs/999`)).status).toBe(404);
  });
});

describe("POST /api/v1/projects/{projectId}/runs/{runNumber}/cancel (#241)", () => {
  let storageDir: string | undefined;
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication | undefined;
  let origin: string;
  let runningRunNumber = 200;

  const cancel = (path: string) =>
    fetch(`${origin}/api/v1/projects${path}/cancel`, { method: "POST" });
  const get = (path: string) => fetch(`${origin}/api/v1/projects${path}`);

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    storageDir = await mkdtemp(join(tmpdir(), "chainops-runs-cancel-"));
    process.env.CHAINOPS_STORAGE_DIR = storageDir;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_GITHUB_APP_ID = "12345";
    process.env.CHAINOPS_GITHUB_APP_PRIVATE_KEY = privateKey;

    app = await NestFactory.create(RunsHttpTestModule, { logger: false, abortOnError: false });
    await app.get(QueueService).start();
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedRun128(tx);
      await seedRun129(tx);
    });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    origin = await app.getUrl();
  });

  beforeEach(() => {
    permissions = new PermissionStandIn({ allow: ["project.view", "run.cancel"] });
    sessionUserId = fx.user.developer.id;
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
      if (storageDir) await rm(storageDir, { recursive: true, force: true });
    }
  });

  async function insertRunningRun(): Promise<number> {
    const runNumber = ++runningRunNumber;
    await app!.get(DatabaseService).withTransaction((tx) =>
      tx.insert(pipelineRuns).values({
        projectId: PROJECT_ID,
        runNumber,
        trigger: "manual",
        triggeredByUserId: fx.user.developer.id,
        branch: "main",
        commitSha: "c".repeat(40),
        configVersionId: m1Ids.configV1,
        correlationId: STAND_IN_CORRELATION_ID,
        status: "running",
        startedAt: new Date(),
      }),
    );
    return runNumber;
  }

  /** A fresh Queued run, isolated from other tests that cancel it. */
  async function insertQueuedRun(): Promise<number> {
    const runNumber = ++runningRunNumber;
    await app!.get(DatabaseService).withTransaction((tx) =>
      tx.insert(pipelineRuns).values({
        projectId: PROJECT_ID,
        runNumber,
        trigger: "manual",
        triggeredByUserId: fx.user.developer.id,
        branch: "feature/queued",
        configVersionId: m1Ids.configV1,
        correlationId: STAND_IN_CORRELATION_ID,
      }),
    );
    return runNumber;
  }

  it("[#241] cancelling a Queued run decides Cancelled at once, no job needed", async () => {
    const runNumber = await insertQueuedRun();
    const response = await cancel(`/${PROJECT_ID}/runs/${runNumber}`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { status: string; outcome: string | null };
    expect(body).toMatchObject({ status: "finished", outcome: "cancelled" });

    expect((await get(`/${PROJECT_ID}/runs/${runNumber}`)).status).toBe(200);
  });

  it("[#241] cancelling a Running run only records the request; outcome is decided by the worker", async () => {
    const runNumber = await insertRunningRun();
    const response = await cancel(`/${PROJECT_ID}/runs/${runNumber}`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { status: string; outcome: string | null };
    expect(body).toMatchObject({ status: "running", outcome: null });

    // Idempotent: cancelling again while still Running does not fail or re-decide anything.
    const second = await cancel(`/${PROJECT_ID}/runs/${runNumber}`);
    expect(second.status).toBe(200);
  });

  it("[#241] cancelling an already-Finished run is 409 M1_RUN_NOT_CANCELLABLE", async () => {
    const response = await cancel(`/${PROJECT_ID}/runs/128`);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "M1_RUN_NOT_CANCELLABLE" });
  });

  it("[TST-09] an insufficient role is 403, not a silent no-op (ADR-020 r2.4)", async () => {
    permissions = new PermissionStandIn({
      allow: ["project.view"],
      deny: { "run.cancel": "ROLE_INSUFFICIENT" },
    });
    const runNumber = await insertQueuedRun();
    const response = await cancel(`/${PROJECT_ID}/runs/${runNumber}`);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "M5_FORBIDDEN" });
    expect((await get(`/${PROJECT_ID}/runs/${runNumber}`)).status).toBe(200);
  });

  it("[TST-09] an archived project is 409 M5_PROJECT_ARCHIVED (Permission-Catalogue row 22, K6)", async () => {
    const lifecycle = app!.get<ProjectLifecycleStandIn>(m5.PROJECT_LIFECYCLE_SERVICE);
    const runNumber = await insertQueuedRun();
    lifecycle.setLifecycle(PROJECT_ID, "archived");
    try {
      const response = await cancel(`/${PROJECT_ID}/runs/${runNumber}`);
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
      expect((await get(`/${PROJECT_ID}/runs/${runNumber}`)).status).toBe(200);
    } finally {
      lifecycle.setLifecycle(PROJECT_ID, "active");
    }
  });

  it("another project's run is 404, even with the run number of an existing run", async () => {
    expect((await cancel(`/${OTHER_PROJECT_ID}/runs/128`)).status).toBe(404);
  });

  it("a missing run number is 404", async () => {
    expect((await cancel(`/${PROJECT_ID}/runs/999999`)).status).toBe(404);
    expect((await cancel(`/${PROJECT_ID}/runs/0`)).status).toBe(404);
  });
});
