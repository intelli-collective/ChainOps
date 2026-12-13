import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { expect, it, vi } from "vitest";
import { demoSeedExtensions } from "../scripts/demo-seed/extensions.js";
import { seedDemoDatabase } from "../scripts/demo-seed/provision.js";
import { artifacts } from "../src/modules/m1-pipeline/infra/tables/artifacts.table.js";
import { pipelineRuns } from "../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { pipelineStages } from "../src/modules/m1-pipeline/infra/tables/pipeline-stages.table.js";
import { startTestDatabase } from "./support/db/global-setup.js";
import { demoReleaseStep } from "./support/m1/demo-release.js";
import { advanceDemoRunStep, demoRunId, demoRunsStep } from "./support/m1/demo-runs.js";

it.each(["fresh", "runs", "release"] as const)(
  "[AC-M1.4.F02] [C-05] upgrades the %s seed with deployment fixtures without replacing run evidence",
  async (source) => {
    const postgres = await startTestDatabase();
    // The artifact-files step writes run #128's files here (#225). The api config wants a path
    // that starts with "/"; on Windows that means the current drive.
    const storageDir = (await mkdtemp(join(tmpdir(), "chainops-demo-storage-")))
      .replace(/^[A-Za-z]:/, "")
      .replaceAll("\\", "/");
    vi.stubEnv("CHAINOPS_STORAGE_DIR", storageDir);
    const password = `${randomBytes(24).toString("hex")}!1`;
    const pool = new pg.Pool({ connectionString: postgres.databaseUrl });
    const db = drizzle({ client: pool, casing: "snake_case" });
    const run128 = () =>
      db
        .select()
        .from(pipelineRuns)
        .where(eq(pipelineRuns.id, demoRunId(128)));
    const stages128 = () =>
      db
        .select()
        .from(pipelineStages)
        .where(eq(pipelineStages.runId, demoRunId(128)))
        .orderBy(pipelineStages.position);
    try {
      await seedDemoDatabase(
        postgres.databaseUrl,
        password,
        source === "runs" ? [demoRunsStep] : source === "release" ? [demoReleaseStep] : [],
      );
      const before = await Promise.all([run128(), stages128()]);
      expect(await seedDemoDatabase(postgres.databaseUrl, password, demoSeedExtensions)).toBe(
        "seeded",
      );
      if (source !== "fresh") expect(await Promise.all([run128(), stages128()])).toEqual(before);
      expect(await db.select().from(pipelineRuns)).toHaveLength(8);
      expect(await db.select().from(pipelineStages)).toHaveLength(48);
      expect(await db.select().from(artifacts)).toHaveLength(2);
      expect(await seedDemoDatabase(postgres.databaseUrl, password, demoSeedExtensions)).toBe(
        "already seeded",
      );
      for (let index = 0; index < 3; index++) {
        expect(
          await seedDemoDatabase(postgres.databaseUrl, password, [
            ...demoSeedExtensions,
            advanceDemoRunStep(),
          ]),
        ).toBe("seeded");
      }
      expect(
        await seedDemoDatabase(postgres.databaseUrl, password, [
          ...demoSeedExtensions,
          advanceDemoRunStep(),
        ]),
      ).toBe("already seeded");
      expect(await seedDemoDatabase(postgres.databaseUrl, password, demoSeedExtensions)).toBe(
        "already seeded",
      );
    } finally {
      await pool.end();
      await postgres.stop();
      vi.unstubAllEnvs();
      await rm(storageDir, { recursive: true, force: true });
    }
  },
  120_000,
);
