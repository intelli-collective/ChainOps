// The thinnest end-to-end path (#194): a signed push goes through the real API, queue and worker
// to a finished run with its approval entry. Only GitHub's HTTP answers and the Docker client are
// faked, because CI has neither a GitHub App nor the runner image in this job.
import { m4, type GitHubInstallationId, type ProjectId } from "@chainops/contracts";
import type { INestApplication, INestApplicationContext } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import { createHmac, generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApi } from "../../src/main.js";
import { githubInstallations } from "../../src/modules/m1-pipeline/infra/tables/github-installations.table.js";
import { pipelineConfigs } from "../../src/modules/m1-pipeline/infra/tables/pipeline-configs.table.js";
import { pipelineRuns } from "../../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { repositories } from "../../src/modules/m1-pipeline/infra/tables/repositories.table.js";
import { webhookDeliveries } from "../../src/modules/m1-pipeline/infra/tables/webhook-deliveries.table.js";
import { RunDockerClient } from "../../src/modules/m1-pipeline/infra/docker/run-docker.client.js";
import { DatabaseService } from "../../src/platform/db/database.service.js";
import { QueueService } from "../../src/platform/queue/queue.service.js";
import { startWorker } from "../../src/worker.js";
import { startTestDatabase } from "../support/db/global-setup.js";
import { fx } from "../support/fixtures/index.js";
import { hardhatArtifactEntries } from "../support/m1/hardhat-artifacts.js";
import { makeTar } from "../support/m1/tar.js";
import { seedTenancy } from "../support/m5/permission-real.js";
import { userCtx } from "../support/stand-ins/m5/index.js";

const projectId: ProjectId = fx.project.chainVault.id;
const commitSha = "c".repeat(40);
const secret = randomBytes(32).toString("hex");

// What Slither 0.11.6 writes for a project with contracts and no findings.
const cleanScan = JSON.stringify({
  success: true,
  error: null,
  results: {
    console: {
      stdout: "",
      stderr: "INFO:Slither:. analyzed (1 contracts with 100 detectors), 0 result(s) found",
    },
  },
});

/** The run container: every command succeeds, and the two archives are what each stage reads. */
function fakeRunContainer() {
  const docker = RunDockerClient.prototype;
  vi.spyOn(docker, "create").mockResolvedValue("d".repeat(64));
  vi.spyOn(docker, "start").mockResolvedValue();
  vi.spyOn(docker, "putArchive").mockResolvedValue();
  vi.spyOn(docker, "attachBuildNetwork").mockResolvedValue();
  vi.spyOn(docker, "detachNetworks").mockResolvedValue();
  vi.spyOn(docker, "killProcesses").mockResolvedValue();
  vi.spyOn(docker, "remove").mockResolvedValue();
  vi.spyOn(docker, "getArchive").mockImplementation((_id, _runId, path) =>
    Promise.resolve(
      path.endsWith("/artifacts")
        ? makeTar(
            hardhatArtifactEntries([
              { sourceName: "contracts/Escrow.sol", contractName: "Escrow" },
            ]),
          )
        : makeTar([{ path: posix.basename(path), content: cleanScan }]),
    ),
  );
  vi.spyOn(docker, "exec").mockImplementation((_id, _runId, spec, onOutput) => {
    if (spec.Cmd[0] === "/usr/bin/realpath") onOutput(`${spec.Cmd.at(-1)}\n`);
    if (spec.Cmd[0] === "/usr/local/bin/chainops-verify-cache") onOutput("0.11.6\n");
    return Promise.resolve(0);
  });
}

/** GitHub's token and source-archive answers. Every other address is fetched for real. */
function fakeGitHub() {
  const realFetch = globalThis.fetch;
  const source = gzipSync(
    makeTar([{ path: "example-repo/contracts/Escrow.sol", content: "contract Escrow {}" }]),
  );
  vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === "codeload.github.com") return Promise.resolve(new Response(source));
    if (url.hostname !== "api.github.com") return realFetch(input, init);
    if (url.pathname.endsWith("/access_tokens")) {
      const expires_at = new Date(Date.now() + 3_600_000).toISOString();
      return Promise.resolve(Response.json({ token: "fixture-token", expires_at }));
    }
    if (url.pathname === "/installation/token") {
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    if (url.pathname.includes("/tarball/")) {
      const location = "https://codeload.github.com/fixture";
      return Promise.resolve(new Response(null, { status: 302, headers: { location } }));
    }
    return Promise.reject(new Error(`Unexpected GitHub request: ${url.pathname}`));
  });
}

describe("walking skeleton: signed push to run outcome", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let api: INestApplication | undefined;
  let worker: INestApplicationContext | undefined;
  let db: DatabaseService;
  let origin: string;
  let storageDir: string;

  const body = JSON.stringify({
    installation: { id: 10001 },
    repository: { id: 20001 },
    ref: "refs/heads/main",
    after: commitSha,
    pusher: { name: "fixture-pusher", email: fx.user.pm.email },
  });
  const delivery = randomUUID();
  const push = () =>
    fetch(`${origin}/api/v1/github/webhook`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-github-event": "push",
        "x-github-delivery": delivery,
        "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`,
      },
      body,
    });

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "chainops-skeleton-"));
    database = await startTestDatabase();
    const { privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    for (const [name, value] of Object.entries({
      DATABASE_URL: database.databaseUrl,
      CHAINOPS_PUBLIC_URL: "http://localhost:3000",
      CHAINOPS_COOKIE_SECURE: "auto",
      CHAINOPS_STORAGE_DIR: storageDir,
      CHAINOPS_RUNS_ENABLED: "true",
      CHAINOPS_RUNS_PER_ORG_PER_DAY: "0",
      CHAINOPS_RUNNER_IMAGE_DIGEST: `sha256:${"0".repeat(64)}`,
      CHAINOPS_GITHUB_APP_ID: "1",
      CHAINOPS_GITHUB_APP_PRIVATE_KEY: privateKey,
      CHAINOPS_GITHUB_APP_WEBHOOK_SECRET: secret,
    })) {
      vi.stubEnv(name, value);
    }
    fakeRunContainer();
    fakeGitHub();

    api = await createApi();
    db = api.get(DatabaseService);
    await api.get(QueueService).start();
    await api.listen(0, "127.0.0.1");
    origin = await api.getUrl();

    const policies = api.get<m4.PolicyService>(m4.POLICY_SERVICE);
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await tx.insert(pipelineConfigs).values({
        projectId,
        version: 1,
        rootDirectory: ".",
        installCommand: "npm ci",
        buildCommand: "npm run build",
        testCommand: "npm test",
        createdByUserId: fx.user.pm.id,
      });
      const [installation] = await tx
        .insert(githubInstallations)
        .values({
          organizationId: fx.org.chainOpsTeam.id,
          githubInstallationId: 10001n,
          githubAccountLogin: "fixture-account",
          repoAccess: "all",
          connectedByUserId: fx.user.owner.id,
        })
        .returning();
      if (!installation) throw new Error("Fixture installation missing");
      await tx.insert(repositories).values({
        projectId,
        installationId: installation.id as GitHubInstallationId,
        githubRepoId: 20001n,
        fullName: "fixture-account/example",
        defaultBranch: "main",
        status: "connected",
      });
      await policies.createDefaultInTx(tx, userCtx(fx.user.pm.id), projectId);
    });

    // Worker-only placeholder key (TST-07), set after the API has started: it refuses it.
    vi.stubEnv("CHAINOPS_WALLET_KEY", Buffer.alloc(32, 1).toString("base64"));
    ({ app: worker } = await startWorker(new EventEmitter()));
    await worker.get(DatabaseService).connect();
    await worker.get(QueueService).start();
  }, 60_000);

  afterAll(async () => {
    try {
      await worker?.close();
      await api?.close();
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      await database?.stop();
      await rm(storageDir, { recursive: true, force: true });
    }
  });

  it("[AC-M1.3.F02][AC-M1.7.F01] a signed push becomes one passed run awaiting approval", async () => {
    expect((await push()).status).toBe(200);

    await vi.waitFor(
      async () => {
        expect(await db.db.select().from(pipelineRuns)).toMatchObject([
          { commitSha, trigger: "push", status: "finished", outcome: "passed" },
        ]);
      },
      { timeout: 60_000, interval: 250 },
    );
    const [run] = await db.db
      .select()
      .from(pipelineRuns)
      .where(eq(pipelineRuns.commitSha, commitSha));
    const { rows: stages } = await db.db.execute(
      sql`select name, status from pipeline.pipeline_stages where run_id = ${run?.id} order by position`,
    );
    expect(stages).toEqual(
      ["checkout", "build", "test", "slither", "policy", "cleanup"].map((name) => ({
        name,
        status: "passed",
      })),
    );
    const governance = api!.get<m4.GovernanceService>(m4.GOVERNANCE_SERVICE);
    const views = await governance.getRunGovernance(userCtx(fx.user.developer.id), [run!.id]);
    expect(views.get(run!.id)).toMatchObject({ approvalStatus: "pending_approval" });

    // The same delivery again: no second run, and the finished one is untouched.
    expect((await push()).status).toBe(200);
    expect(await db.db.select().from(pipelineRuns)).toEqual([run]);
    expect(await db.db.select().from(webhookDeliveries)).toMatchObject([
      { deliveryId: delivery, result: "accepted", duplicateCount: 1 },
    ]);
  }, 90_000);
});
