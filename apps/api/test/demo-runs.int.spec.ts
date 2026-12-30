import { randomBytes } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import type { m1, Page } from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { seedDemoDatabase } from "../scripts/demo-seed/provision.js";
import { createApi } from "../src/main.js";
import type { RunDetail } from "../src/modules/m1-pipeline/application/run-read.service.js";
import { canTransitionRun } from "../src/modules/m1-pipeline/domain/run-status.js";
import { RunExecutionRepository } from "../src/modules/m1-pipeline/infra/run-execution.repository.js";
import { pipelineConfigs } from "../src/modules/m1-pipeline/infra/tables/pipeline-configs.table.js";
import { pipelineRuns } from "../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { pipelineStages } from "../src/modules/m1-pipeline/infra/tables/pipeline-stages.table.js";
import { DatabaseService } from "../src/platform/db/database.service.js";
import { startTestDatabase } from "./support/db/global-setup.js";
import { fx } from "./support/fixtures/index.js";
import { advanceDemoRunStep, demoRunId, demoRunsStep } from "./support/m1/demo-runs.js";

describe("[C-05] demo run fixtures on PostgreSQL and the real API", () => {
  const password = `${randomBytes(24).toString("hex")}!1`;
  let postgres: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let base: string;
  let owner: string;
  let outsider: string;
  const path = `/projects/${fx.project.chainVault.id}/runs`;
  const seed = () => seedDemoDatabase(postgres.databaseUrl, password, [demoRunsStep]);
  const advance = () =>
    seedDemoDatabase(postgres.databaseUrl, password, [demoRunsStep, advanceDemoRunStep()]);

  beforeAll(async () => {
    postgres = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", postgres.databaseUrl);
    vi.stubEnv("CHAINOPS_COOKIE_SECURE", "false");
    await seedDemoDatabase(postgres.databaseUrl, password);
    app = await createApi();
    db = app.get(DatabaseService);
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    async function signIn(email: string) {
      const response = await fetch(`${base}/auth/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ email, password }),
      });
      expect(response.status).toBe(200);
      const cookie = response.headers.get("set-cookie")?.split(";")[0];
      if (!cookie) throw new Error("Missing demo session");
      return cookie;
    }
    owner = await signIn(fx.user.owner.email);
    outsider = await signIn("outsider@chainops.example");
  });

  beforeEach(async () => {
    // This is the suite's private disposable database, not the developer's Compose data.
    await db.withTransaction(async (tx) => {
      await tx.delete(pipelineStages);
      await tx.delete(pipelineRuns);
      await tx.delete(pipelineConfigs);
    });
  });

  afterAll(async () => {
    await app?.close();
    await postgres?.stop();
    vi.unstubAllEnvs();
  });

  const get = (suffix = "", cookie = owner, headers: Record<string, string> = {}) =>
    fetch(`${base}${path}${suffix}`, { headers: { cookie, ...headers } });
  const snapshot = () =>
    Promise.all([
      db.db.select().from(pipelineConfigs).orderBy(pipelineConfigs.id),
      db.db.select().from(pipelineRuns).orderBy(pipelineRuns.id),
      db.db.select().from(pipelineStages).orderBy(pipelineStages.id),
    ]);

  it("[C-05] upgrades an existing S-02 baseline once and exposes every status/outcome", async () => {
    expect(await seed()).toBe("seeded");
    const before = await snapshot();
    expect(before.map((rows) => rows.length)).toEqual([1, 8, 48]);
    expect(await seed()).toBe("already seeded");
    expect(await snapshot()).toEqual(before);
    const response = await get();
    expect(response.status).toBe(200);
    const list = (await response.json()) as Page<m1.RunSummary>;
    expect(new Set(list.items.map((run: { status: string }) => run.status))).toEqual(
      new Set(["queued", "running", "finished"]),
    );
    expect(new Set(list.items.map((run: { outcome: string | null }) => run.outcome))).toEqual(
      new Set([
        null,
        "passed",
        "policy_blocked",
        "compile_failed",
        "test_failed",
        "cancelled",
        "execution_error",
      ]),
    );
  });

  it("[C-05] changes real API detail through Test, Cleanup and Finished without rewinding", async () => {
    await seed();
    let previous = (await (await get("/130")).json()) as RunDetail;
    for (const [stage, status, outcome] of [
      ["test", "running", null],
      ["cleanup", "running", "passed"],
      ["cleanup", "finished", "passed"],
    ] as const) {
      expect(await advance()).toBe("seeded");
      const changed = await get("/130");
      expect(changed.status).toBe(200);
      const next = (await changed.json()) as RunDetail;
      expect(next.status).toBe(status);
      expect(next.outcome).toBe(outcome);
      if (previous.status !== next.status || previous.outcome !== next.outcome) {
        expect(canTransitionRun(previous, next)).toBe(true);
      }
      expect(next.stages.find((value) => value.name === stage)?.status).toBe(
        status === "finished" ? "passed" : "running",
      );
      previous = next;
      expect(await seed()).toBe("already seeded");
    }
    const terminal = await snapshot();
    expect(await advance()).toBe("already seeded");
    expect(await snapshot()).toEqual(terminal);
  }, 30_000);

  it("[C-05] preserves partial fixtures instead of filling in or replacing evidence", async () => {
    await seed();
    await db.withTransaction((tx) =>
      tx
        .delete(pipelineStages)
        .where(and(eq(pipelineStages.runId, demoRunId(130)), eq(pipelineStages.name, "build"))),
    );
    const before = await snapshot();
    await expect(seed()).rejects.toThrow("Partial or conflicting demo data");
    await expect(advance()).rejects.toThrow("Partial or conflicting demo data");
    expect(await snapshot()).toEqual(before);
  });

  it("[C-05] preserves an existing pipeline configuration instead of replacing it", async () => {
    await db.withTransaction((tx) =>
      tx.insert(pipelineConfigs).values({
        projectId: fx.project.chainVault.id,
        version: 1,
        rootDirectory: "contracts",
        installCommand: "npm ci",
        buildCommand: "npm run build",
        testCommand: "npm test",
        createdByUserId: fx.user.pm.id,
      }),
    );
    const before = await snapshot();
    await expect(seed()).rejects.toThrow("Partial or conflicting demo data");
    expect(await snapshot()).toEqual(before);
  });

  it("[C-05] refuses to advance a modified run or a mismatched baseline password", async () => {
    await seed();
    const before = await snapshot();
    await expect(
      seedDemoDatabase(postgres.databaseUrl, `${password}x`, [demoRunsStep, advanceDemoRunStep()]),
    ).rejects.toThrow("Partial or conflicting demo data");
    expect(await snapshot()).toEqual(before);
    await db.withTransaction((tx) =>
      tx
        .update(pipelineRuns)
        .set({ branch: "real-work" })
        .where(eq(pipelineRuns.id, demoRunId(130))),
    );
    const modified = await snapshot();
    await expect(advance()).rejects.toThrow("Partial or conflicting demo data");
    expect(await snapshot()).toEqual(modified);
  });

  it.each([
    [0, "execution_error"],
    [1, "execution_error"],
    [2, "passed"],
  ] as const)(
    "[#240] accepts run #130 after a worker's sweeper ended it at step %i",
    async (steps, outcome) => {
      await seed();
      for (let step = 0; step < steps; step++) expect(await advance()).toBe("seeded");
      const execution = new RunExecutionRepository();
      const key = { projectId: fx.project.chainVault.id, runId: demoRunId(130) };
      // Run 130's seeded startedAt is anchored to the fixture "now" (2026-12-05); interrupting
      // it against the real wall clock computes a duration that overflows the durationMs column
      // once enough real time has passed. Freeze Date to the fixture's time so the computed
      // duration stays realistic, without touching real async I/O timers.
      vi.useFakeTimers({ now: new Date("2026-12-05T10:05:00.000Z"), toFake: ["Date"] });
      try {
        await db.withTransaction(async (tx) => {
          await execution.interruptInTx(tx, key, {
            code: "worker_interrupted",
            summary: "Worker interrupted",
          });
          await execution.finishInterruptedInTx(tx, key, true);
        });
      } finally {
        vi.useRealTimers();
      }
      const ended = await snapshot();
      expect(ended[1].find(({ id }) => id === key.runId)).toMatchObject({
        status: "finished",
        outcome,
      });
      expect(await seed()).toBe("already seeded");
      expect(await advance()).toBe("already seeded");
      expect(await snapshot()).toEqual(ended);
    },
    30_000,
  );

  it("[C-05] serializes concurrent seeds and advances through the existing shared lock", async () => {
    expect((await Promise.all([seed(), seed()])).sort()).toEqual(["already seeded", "seeded"]);
    expect(await Promise.all([advance(), advance()])).toEqual(["seeded", "seeded"]);
    const response = await get("/130");
    const detail = (await response.json()) as RunDetail;
    expect(detail.status).toBe("running");
    expect(detail.outcome).toBe("passed");
    expect((await snapshot()).map((rows) => rows.length)).toEqual([1, 8, 48]);
  });

  it("[C-05] still hides populated list and detail from the seeded outsider", async () => {
    await seed();
    expect((await get("", outsider)).status).toBe(404);
    expect((await get("/130", outsider)).status).toBe(404);
    expect((await get("/999999")).status).toBe(404);
  });
});
