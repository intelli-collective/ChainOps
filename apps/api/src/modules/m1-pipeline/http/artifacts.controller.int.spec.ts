// HTTP tests for GET /api/v1/projects/{projectId}/runs/{runNumber}/artifacts (#225, M1.5.F01) and
// for the project's artifact list and detail (#242, M1.5.F02).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type ArtifactId,
  type CommitSha,
  m4,
  m5,
  type ProjectId,
  type RunId,
} from "@chainops/contracts";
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
import { m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import {
  seedOtherOrganizationProject,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { requestContextProviders } from "../../../../test/support/m5/request-context.providers.js";
import { GovernanceServiceStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import {
  AuditStandIn,
  MembersDirectoryStandIn,
  PermissionStandIn,
  NotificationStandIn,
  ProjectLifecycleStandIn,
  STAND_IN_CORRELATION_ID,
} from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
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
import { artifacts } from "../infra/tables/artifacts.table.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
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

const RUN_130 = "019ae000-0000-7000-8000-000000000730" as RunId;
const ROYALTY_ID = "019ae000-0000-7000-8000-000000000731" as ArtifactId;
const VAULT_ID = "019ae000-0000-7000-8000-000000000732" as ArtifactId;

/** A newer run whose tests failed: two contracts of one source file, their files missing. */
async function seedRun130(tx: Tx): Promise<void> {
  const at = new Date("2026-12-06T10:00:00.000Z");
  await tx.insert(pipelineRuns).values({
    id: RUN_130,
    projectId: PROJECT_ID,
    runNumber: 130,
    trigger: "manual",
    triggeredByUserId: fx.user.developer.id,
    commitSha: "b74a1d0".padEnd(40, "0") as CommitSha,
    branch: "main",
    configVersionId: m1Ids.configV1,
    status: "finished",
    outcome: "test_failed",
    correlationId: STAND_IN_CORRELATION_ID,
    createdAt: at,
    startedAt: at,
    outcomeAt: at,
    finishedAt: at,
  });
  await tx.insert(artifacts).values(
    (
      [
        [ROYALTY_ID, "Royalty_Splitter"],
        [VAULT_ID, "Royalty_Vault"],
      ] as const
    ).map(([id, contractName]) => ({
      id,
      projectId: PROJECT_ID,
      runId: RUN_130,
      contractName,
      sourceFile: "contracts/Royalty.sol",
      kind: "deployable" as const,
      storageKey: "artifact-fixture-missing",
      sha256: "c".repeat(64),
      sizeBytes: 8,
      compilerVersion: "0.8.28",
      compilerSettings: {},
    })),
  );
}

@Global()
@Module({
  providers: [
    { provide: m5.PERMISSION_SERVICE, useValue: permissionService },
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: new ProjectLifecycleStandIn() },
    { provide: m5.MEMBERS_DIRECTORY, useValue: new MembersDirectoryStandIn() },
    ...requestContextProviders(() => sessionUserId),
    { provide: m5.AUDIT_SERVICE, useValue: new AuditStandIn() },
    { provide: m5.NOTIFICATION_SERVICE, useValue: new NotificationStandIn() },
    // RunFinalizeService now lives in the shared PipelineModule (#241), which
    // PipelineHttpModule imports, so M4's hook must resolve even in this unrelated suite.
    { provide: m4.GOVERNANCE_SERVICE, useValue: new GovernanceServiceStandIn() },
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
    m4.GOVERNANCE_SERVICE,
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
      await seedRun130(tx);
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

  interface ListBody {
    items: {
      artifactId: string;
      contractName: string;
      kind: string;
      run: { runNumber: number; outcome: string; commitSha: string; artifactCount: number };
    }[];
    nextCursor: string | null;
    counts: { total: number; deployable: number; testOnly: number };
    runNumbers: number[];
  }
  const list = async (query = ""): Promise<ListBody> => {
    const response = await get(`/${PROJECT_ID}/artifacts${query}`);
    expect(response.status).toBe(200);
    return (await response.json()) as ListBody;
  };
  const names = (body: ListBody) => body.items.map((item) => item.contractName);

  it("[AC-M1.5.F02-01] lists every run's artifacts, newest run first, with the totals", async () => {
    const body = await list();
    expect(body.items.map((i) => [i.run.runNumber, i.contractName, i.run.artifactCount])).toEqual([
      [130, "Royalty_Splitter", 2],
      [130, "Royalty_Vault", 2],
      [128, "Escrow", 2],
      [128, "MockToken", 2],
    ]);
    expect(body.items.map((i) => i.run.outcome)).toEqual([
      "test_failed",
      "test_failed",
      "passed",
      "passed",
    ]);
    expect(body.counts).toEqual({ total: 4, deployable: 3, testOnly: 1 });
    expect(body.runNumbers).toEqual([130, 128]);
    expect(body.nextCursor).toBeNull();
    expect(JSON.stringify(body)).not.toMatch(/storageKey|bytecode|0x6080/);
  });

  it("[API-15] pages by cursor without repeating or skipping a row", async () => {
    const seen: string[] = [];
    let cursor: string | null = "";
    // One row a page, so every boundary is crossed, including inside one source file.
    for (let page = 0; cursor !== null && page < 10; page += 1) {
      const body: ListBody = await list(`?limit=1${cursor ? `&cursor=${cursor}` : ""}`);
      // The run's total does not depend on where the page ends.
      expect(body.items[0]?.run.artifactCount).toBe(2);
      seen.push(...names(body));
      cursor = body.nextCursor;
    }
    expect(seen).toEqual(["Royalty_Splitter", "Royalty_Vault", "Escrow", "MockToken"]);
  });

  it("[API-15] accepts the cursor of the longest non-ASCII source path", async () => {
    const position = [128, "\u5408".repeat(512), "Escrow"];
    const cursor = Buffer.from(JSON.stringify(position)).toString("base64url");
    expect(cursor.length).toBeGreaterThan(2000);
    await list(`?cursor=${cursor}`);
  });

  it("[AC-M1.5.F02-02] filters by Kind and run, and searches name, file, source and commit", async () => {
    expect(names(await list("?kind=test_only"))).toEqual(["MockToken"]);
    expect(names(await list("?runNumber=128"))).toEqual(["Escrow", "MockToken"]);
    expect(names(await list("?q=escrow.json"))).toEqual(["Escrow"]);
    const run130 = ["Royalty_Splitter", "Royalty_Vault"];
    expect(names(await list("?q=contracts/Royalty"))).toEqual(run130);
    expect(names(await list("?q=b74a1d0"))).toEqual(run130);
    // "_" and "%" are text, not wildcards.
    expect(names(await list("?q=_"))).toEqual(run130);
    expect(names(await list("?q=%25"))).toEqual([]);
    const filtered = await list("?kind=test_only");
    expect(filtered.counts.total).toBe(4);
  });

  it("refuses a bad query or cursor", async () => {
    const cursor = (value: unknown) =>
      `?cursor=${Buffer.from(JSON.stringify(value)).toString("base64url")}`;
    for (const query of [
      "?cursor=nope",
      "?kind=released",
      "?limit=101",
      "?sort=name",
      "?q=%00",
      cursor([3_000_000_000, "a", "b"]),
      cursor([1, "a\u0000", "b"]),
    ]) {
      expect((await get(`/${PROJECT_ID}/artifacts${query}`)).status).toBe(400);
    }
  });

  it("[AC-M1.5.F02-03] one artifact shows its contract, commit, run and SHA-256", async () => {
    const escrow = (await list()).items.find((item) => item.contractName === "Escrow");
    const response = await get(`/${PROJECT_ID}/artifacts/${escrow?.artifactId ?? ""}`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      contractName: "Escrow",
      sourcePath: "contracts/Escrow.sol",
      kind: "deployable",
      compilerVersion: "0.8.28",
      integrity: "verified",
      bytecodeBytes: { creation: 17, deployed: 2 },
      run: { runNumber: 128, outcome: "passed", branch: "main" },
    });
    expect(String(body.sha256)).toMatch(/^[0-9a-f]{64}$/);
    expect((body.run as { commitSha: string }).commitSha).toMatch(/^[0-9a-f]{40}$/);
    expect(JSON.stringify(body)).not.toMatch(/storageKey|0x6080/);
  });

  it("[AC-M1.5.F02-04] an artifact whose file is missing is shown as failed, without sizes", async () => {
    const body = (await (await get(`/${PROJECT_ID}/artifacts/${ROYALTY_ID}`)).json()) as object;
    expect(body).toMatchObject({ integrity: "failed", bytecodeBytes: null });
  });

  it("[TST-09] list and detail answer 404 to an outsider and to another project", async () => {
    const detail = `/${PROJECT_ID}/artifacts/${ROYALTY_ID}`;
    permissions = new PermissionStandIn({ deny: { "project.view": "NOT_PROJECT_MEMBER" } });
    for (const path of [`/${PROJECT_ID}/artifacts`, detail]) {
      const response = await get(path);
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });
    }
    permissions = new PermissionStandIn({ allow: ["project.view"] });
    expect((await get(`/${OTHER_PROJECT_ID}/artifacts`)).status).toBe(404);
    expect((await get(`/${OTHER_PROJECT_ID}/artifacts/${ROYALTY_ID}`)).status).toBe(404);
    expect(
      (await get(`/${PROJECT_ID}/artifacts/019ae000-0000-7000-8000-0000000007ff`)).status,
    ).toBe(404);
    sessionUserId = "019ae000-0000-7000-8000-0000000001fe" as typeof sessionUserId;
    expect((await get(`/${PROJECT_ID}/artifacts`)).status).toBe(404);
  });

  it("[TST-09] list and detail still answer for an archived project (ADR-024)", async () => {
    const db = app?.get(DatabaseService);
    if (!db) throw new Error("app not ready");
    await db.withTransaction((tx) =>
      setGovernanceFixtureArchived(tx, PROJECT_ID, new Date("2026-12-05T10:00:00.000Z")),
    );
    try {
      expect((await list()).items).toHaveLength(4);
      expect((await get(`/${PROJECT_ID}/artifacts/${ROYALTY_ID}`)).status).toBe(200);
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, PROJECT_ID, null));
    }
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
