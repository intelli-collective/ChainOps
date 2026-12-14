// HTTP tests for GET /api/v1/projects/{projectId}/runs/{runNumber}/artifacts (#225, M1.5.F01).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m5, type ProjectId } from "@chainops/contracts";
import { generateKeyPairSync } from "node:crypto";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { setGovernanceFixtureArchived } from "../../../../test/support/m1/governance-runs.js";
import { seedStoredRun128Artifacts } from "../../../../test/support/m1/artifacts.js";
import { seedRun128, seedRun129 } from "../../../../test/support/m1/runs.js";
import {
  seedOtherOrganizationProject,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { requestContextProviders } from "../../../../test/support/m5/request-context.providers.js";
import {
  AuditStandIn,
  MembersDirectoryStandIn,
  PermissionStandIn,
  NotificationStandIn,
  ProjectLifecycleStandIn,
} from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import {
  GITHUB_APP_TOKEN_CLIENT,
  type GitHubAppTokenClient,
} from "../application/installation-token.service.js";
import {
  GITHUB_REPOSITORIES_CLIENT,
  type GitHubRepositoriesClient,
} from "../application/repositories.service.js";
import { ARTIFACT_STORE, type ArtifactStore } from "../public/artifact-store.js";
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
  createInstallationToken: () => Promise.reject(new Error("not used by the artifacts route")),
};
const unusedReposClient: GitHubRepositoriesClient = {
  listInstallationRepositories: () => Promise.reject(new Error("not used by the artifacts route")),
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
    { provide: GITHUB_APP_TOKEN_CLIENT, useValue: unusedTokenClient },
    { provide: GITHUB_REPOSITORIES_CLIENT, useValue: unusedReposClient },
    {
      provide: INSTALL_SESSION_RESOLVER,
      useValue: () => ({ userId: fx.user.developer.id, sessionId: "http-session-artifacts" }),
    },
  ],
  exports: [
    m5.PERMISSION_SERVICE,
    m5.CALL_CONTEXT_FACTORY,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.MEMBERS_DIRECTORY,
    m5.AUDIT_SERVICE,
    m5.NOTIFICATION_SERVICE,
    GITHUB_APP_TOKEN_CLIENT,
    GITHUB_REPOSITORIES_CLIENT,
    INSTALL_SESSION_RESOLVER,
  ],
})
class ArtifactsTestDepsModule {}

@Module({
  imports: [PlatformModule.forRuntime("api"), ArtifactsTestDepsModule, PipelineHttpModule],
})
class ArtifactsHttpTestModule {}

describe("GET /api/v1/projects/{projectId}/runs/{runNumber}/artifacts (#225)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication | undefined;
  let origin: string;
  let storageDir = "";
  let escrowKey = "";

  const get = (path: string) => fetch(`${origin}/api/v1/projects${path}`);
  const artifactsOf = (runNumber: number) => get(`/${PROJECT_ID}/runs/${runNumber}/artifacts`);

  beforeAll(async () => {
    database = await startTestDatabase();
    // The config wants a path that starts with "/"; on Windows that means the current drive.
    storageDir = (await mkdtemp(join(tmpdir(), "chainops-artifacts-http-")))
      .replace(/^[A-Za-z]:/, "")
      .replaceAll("\\", "/");
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_STORAGE_DIR = storageDir;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_GITHUB_APP_ID = "12345";
    process.env.CHAINOPS_GITHUB_APP_PRIVATE_KEY = privateKey;

    app = await NestFactory.create(ArtifactsHttpTestModule, { logger: false, abortOnError: false });
    const db = app.get(DatabaseService);
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedOtherOrganizationProject(tx, OTHER_PROJECT_ID);
      await seedRun128(tx);
      await seedRun129(tx);
    });
    const store = app.get<ArtifactStore>(ARTIFACT_STORE, { strict: false });
    escrowKey = (await seedStoredRun128Artifacts(db, store)).escrow.storageKey;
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
      await rm(storageDir, { recursive: true, force: true });
    }
  });

  it("[AC-M1.5.F01-01] lists each contract of a passed run with its SHA-256 and Kind", async () => {
    const response = await artifactsOf(128);
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      runNumber: number;
      items: Record<string, unknown>[];
    };
    expect(body.runNumber).toBe(128);
    expect(body.items.map((a) => [a.contractName, a.kind, a.integrity])).toEqual([
      ["Escrow", "deployable", "verified"],
      ["MockToken", "test_only", "verified"],
    ]);
    for (const item of body.items) {
      expect(String(item.sha256)).toMatch(/^[0-9a-f]{64}$/);
      expect(typeof item.sourcePath).toBe("string");
      expect(item.compilerVersion).toBe("0.8.28");
      expect(typeof item.sizeBytes).toBe("number");
      expect(Number.isFinite(Date.parse(String(item.createdAt)))).toBe(true);
    }
    // No bytecode, no storage location.
    expect(JSON.stringify(body)).not.toMatch(/storageKey|bytecode|0x6080/);
  });

  it("a run that has not built yet has an empty list", async () => {
    expect(await (await artifactsOf(129)).json()).toEqual({ runNumber: 129, items: [] });
  });

  it("[TST-09] permission denied is 404, not 403 (API-06)", async () => {
    permissions = new PermissionStandIn({ deny: { "project.view": "NOT_PROJECT_MEMBER" } });
    const response = await artifactsOf(128);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });
    expect(permissions.checks[0]).toMatchObject({ action: "project.view" });
  });

  it("[TST-09] an archived project still answers: the route only reads (ADR-024)", async () => {
    const db = app?.get(DatabaseService);
    if (!db) throw new Error("app not ready");
    await db.withTransaction((tx) =>
      setGovernanceFixtureArchived(tx, PROJECT_ID, new Date("2026-12-05T10:00:00.000Z")),
    );
    try {
      const response = await artifactsOf(128);
      expect(response.status).toBe(200);
      expect(((await response.json()) as { items: unknown[] }).items).toHaveLength(2);
      expect(permissions.checks.map((check) => check.action)).toEqual(["project.view"]);
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, PROJECT_ID, null));
    }
  });

  it("[AC-T-M1-022-02] another project's run is 404", async () => {
    expect((await get(`/${OTHER_PROJECT_ID}/runs/128/artifacts`)).status).toBe(404);
  });

  it("[S-01] a user outside the project's organization gets 404", async () => {
    sessionUserId = "019ae000-0000-7000-8000-0000000001fe" as typeof sessionUserId;
    expect((await artifactsOf(128)).status).toBe(404);
  });

  it("refuses a bad or unknown run number", async () => {
    expect((await artifactsOf(999)).status).toBe(404);
    expect((await artifactsOf(0)).status).toBe(404);
    expect((await get(`/${PROJECT_ID}/runs/abc/artifacts`)).status).toBe(400);
  });

  it("[AC-M1.5.F01-03] a stored file changed on disk is marked failed, the others stay verified", async () => {
    const path = join(storageDir, escrowKey);
    await chmod(path, 0o644);
    await writeFile(path, "changed on disk");
    const body = (await (await artifactsOf(128)).json()) as {
      items: { contractName: string; integrity: string; sha256: string }[];
    };
    expect(body.items.map((a) => [a.contractName, a.integrity])).toEqual([
      ["Escrow", "failed"],
      ["MockToken", "verified"],
    ]);
  });
});
