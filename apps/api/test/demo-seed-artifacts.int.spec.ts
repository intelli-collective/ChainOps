// The demo seed gives run #128's artifacts real stored files, so the Artifacts tab shows them as
// verified and C-017 can read their bytes (#225). Own database: the seed is committed.
import { randomBytes } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ConfigService } from "@nestjs/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { demoArtifactFilesStep, demoReleaseStep } from "./support/m1/demo-release.js";
import { demoSeedExtensions } from "../scripts/demo-seed/extensions.js";
import { seedDemoDatabase } from "../scripts/demo-seed/provision.js";
import { ArtifactsQueryService } from "../src/modules/m1-pipeline/application/artifacts-query.service.js";
import { ArtifactReadServiceImpl } from "../src/modules/m1-pipeline/application/artifact-read.service.js";
import { ArtifactsRepository } from "../src/modules/m1-pipeline/infra/artifacts.repository.js";
import { FilesystemArtifactStore } from "../src/modules/m1-pipeline/infra/artifact-store.fs.js";
import { RunsRepository } from "../src/modules/m1-pipeline/infra/runs.repository.js";
import { DatabaseService } from "../src/platform/db/database.service.js";
import { startTestDatabase } from "./support/db/global-setup.js";
import { fx } from "./support/fixtures/index.js";
import { run128Sha256 } from "./support/m1/artifacts.js";
import { m1Ids } from "./support/stand-ins/m1/index.js";
import { userCtx } from "./support/stand-ins/m5/index.js";

describe("[#225] demo seed: run #128 artifacts are verified", () => {
  const password = `${randomBytes(24).toString("hex")}!1`;
  let postgres: Awaited<ReturnType<typeof startTestDatabase>>;
  let storageDir: string;
  let db: DatabaseService;
  const ctx = userCtx(fx.user.pm.id);

  beforeAll(async () => {
    postgres = await startTestDatabase();
    storageDir = await mkdtemp(join(tmpdir(), "chainops-demo-artifacts-"));
    vi.stubEnv("CHAINOPS_STORAGE_DIR", storageDir);
    vi.stubEnv("DATABASE_URL", postgres.databaseUrl);
    db = new DatabaseService("api");
  });

  afterAll(async () => {
    try {
      await db?.onApplicationShutdown();
    } finally {
      await postgres?.stop();
      vi.unstubAllEnvs();
      await rm(storageDir, { recursive: true, force: true });
    }
  });

  const store = () =>
    new FilesystemArtifactStore(new ConfigService({ CHAINOPS_STORAGE_DIR: storageDir }));
  const reads = () =>
    new ArtifactReadServiceImpl(db, new ArtifactsRepository(), new RunsRepository(), store());

  it("a database seeded before this step is repaired, then left alone", async () => {
    // As seeded before #225: rows with placeholder storage keys and no files.
    expect(await seedDemoDatabase(postgres.databaseUrl, password, [demoReleaseStep])).toBe(
      "seeded",
    );
    expect(await reads().getDeployableArtifact(ctx, m1Ids.escrowArtifact)).toMatchObject({
      ok: false,
      error: { code: "M1_ARTIFACT_INTEGRITY_FAILED" },
    });

    expect(await seedDemoDatabase(postgres.databaseUrl, password, demoSeedExtensions)).toBe(
      "seeded",
    );
    expect(await seedDemoDatabase(postgres.databaseUrl, password, demoSeedExtensions)).toBe(
      "already seeded",
    );
    const names = await readdir(join(storageDir, "artifacts", fx.project.chainVault.id));
    expect(names.sort()).toEqual([run128Sha256.escrow, run128Sha256.mock].sort());
  });

  it("[AC-M1.5.F01-01] the Artifacts tab reads both contracts as verified with their SHA-256", async () => {
    const service = new ArtifactsQueryService(
      db,
      new ArtifactsRepository(),
      new RunsRepository(),
      store(),
      { can: () => Promise.resolve({ allowed: true }) } as never,
    );
    const result = await service.listForRunNumber(
      { ...ctx, projectId: fx.project.chainVault.id },
      fx.project.chainVault.id,
      128,
    );
    expect(result).toMatchObject({ ok: true });
    if (!result.ok) return;
    expect(result.value.items.map((a) => [a.contractName, a.kind, a.integrity, a.sha256])).toEqual([
      ["Escrow", "deployable", "verified", run128Sha256.escrow],
      ["MockToken", "test_only", "verified", run128Sha256.mock],
    ]);
  });

  it("[AC-M1.5.F01-04] M2 can read the deployable bytes; the mock is refused", async () => {
    const service = reads();
    expect(await service.getDeployableArtifact(ctx, m1Ids.escrowArtifact)).toMatchObject({
      ok: true,
      value: { sha256: run128Sha256.escrow, kind: "deployable" },
    });
    expect(await service.getDeployableArtifact(ctx, m1Ids.mockArtifact)).toMatchObject({
      ok: false,
      error: { code: "M1_ARTIFACT_NOT_DEPLOYABLE" },
    });
  });

  it("the step is a conflict when the release rows are missing", async () => {
    const empty = await startTestDatabase();
    try {
      await expect(
        seedDemoDatabase(empty.databaseUrl, password, [demoArtifactFilesStep]),
      ).rejects.toThrow(/conflict/i);
    } finally {
      await empty.stop();
    }
  }, 120_000);
});
