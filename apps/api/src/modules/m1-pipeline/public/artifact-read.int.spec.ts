// C-017 contract suite: artifact reads (ADR-026 rule 9, TST-11), against the real service (#225)
// and the stand-in.
import type { m1, ProjectId } from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedStoredRun128Artifacts } from "../../../../test/support/m1/artifacts.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { ArtifactReadServiceStandIn, m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ArtifactReadServiceImpl } from "../application/artifact-read.service.js";
import { ArtifactsRepository } from "../infra/artifacts.repository.js";
import { FilesystemArtifactStore } from "../infra/artifact-store.fs.js";
import { RunsRepository } from "../infra/runs.repository.js";

type ArtifactReadService = m1.ArtifactReadService;

const ctx = userCtx(fx.user.developer.id);

const artifactContract = defineContractSuite<ArtifactReadService>(
  "ArtifactReadService",
  (artifacts) => {
    it("[C-017] lists the artifacts of a run with their Kind", async () => {
      const result = await artifacts().listForRun(ctx, m1Ids.run128);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.map((ref) => [ref.contractName, ref.kind])).toEqual([
        ["Escrow", "deployable"],
        ["MockToken", "test_only"],
      ]);
    });

    it("[C-017] a run not in scope is not found", async () => {
      expect(await artifacts().listForRun(ctx, m1Ids.unknownRun)).toMatchObject({
        ok: false,
        error: { code: "PLATFORM_NOT_FOUND" },
      });
    });

    it("[C-017] returns the validated ABI of an artifact", async () => {
      const result = await artifacts().get(ctx, m1Ids.escrowArtifact);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.abi.some((item) => item.type === "constructor")).toBe(true);
    });

    it("[C-017] returns deployable bytes for a Deployable artifact", async () => {
      const result = await artifacts().getDeployableArtifact(ctx, m1Ids.escrowArtifact);
      expect(result).toMatchObject({ ok: true, value: { kind: "deployable" } });
      if (result.ok) expect(result.value.creationBytecode).toMatch(/^0x[0-9a-f]+$/);
    });

    it("[C-017] refuses a Test only artifact with M1_ARTIFACT_NOT_DEPLOYABLE", async () => {
      expect(await artifacts().getDeployableArtifact(ctx, m1Ids.mockArtifact)).toMatchObject({
        ok: false,
        error: { category: "ineligible", code: "M1_ARTIFACT_NOT_DEPLOYABLE" },
      });
    });

    it("[C-017] an unknown artifact is not found", async () => {
      expect(await artifacts().get(ctx, m1Ids.unknownArtifact)).toMatchObject({
        ok: false,
        error: { code: "PLATFORM_NOT_FOUND" },
      });
    });
  },
);

artifactContract("stand-in", () => new ArtifactReadServiceStandIn());

it("[C-017] stand-in reports an integrity failure", async () => {
  const artifacts = new ArtifactReadServiceStandIn({ integrityFailures: [m1Ids.escrowArtifact] });
  expect(await artifacts.getDeployableArtifact(ctx, m1Ids.escrowArtifact)).toMatchObject({
    ok: false,
    error: { category: "ineligible", code: "M1_ARTIFACT_INTEGRITY_FAILED" },
  });
});

describe("ArtifactReadService (real, own database)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let db: DatabaseService | undefined;
  let service: ArtifactReadServiceImpl | undefined;
  let storageDir = "";
  let stored: Awaited<ReturnType<typeof seedStoredRun128Artifacts>> | undefined;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    storageDir = await mkdtemp(join(tmpdir(), "chainops-c017-"));
    const store = new FilesystemArtifactStore(
      new ConfigService({ CHAINOPS_STORAGE_DIR: storageDir }),
    );
    db = new DatabaseService("api");
    const database_ = db;
    await database_.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedRun128(tx);
    });
    stored = await seedStoredRun128Artifacts(database_, store);
    service = new ArtifactReadServiceImpl(
      database_,
      new ArtifactsRepository(),
      new RunsRepository(),
      store,
    );
  });

  afterAll(async () => {
    try {
      await db?.onApplicationShutdown();
    } finally {
      await database?.stop();
      await rm(storageDir, { recursive: true, force: true });
    }
  });

  artifactContract("real", () => {
    if (!service) throw new Error("database not ready");
    return service;
  });

  it("[C-017] a context for another project sees nothing", async () => {
    if (!service) throw new Error("database not ready");
    const other = userCtx(
      fx.user.developer.id,
      "019ae000-0000-7000-8000-000000000399" as ProjectId,
    );
    expect(await service.listForRun(other, m1Ids.run128)).toMatchObject({ ok: false });
    expect(await service.get(other, m1Ids.escrowArtifact)).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
    expect(await service.getDeployableArtifact(other, m1Ids.escrowArtifact)).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
  });

  it("[C-017] a context without a project sees nothing", async () => {
    if (!service) throw new Error("database not ready");
    const noProject = { ...ctx, projectId: undefined };
    expect(await service.get(noProject, m1Ids.escrowArtifact)).toMatchObject({ ok: false });
  });

  it("[C-017] the returned SHA-256 is the one saved with the artifact", async () => {
    if (!service || !stored) throw new Error("database not ready");
    const result = await service.getDeployableArtifact(ctx, m1Ids.escrowArtifact);
    expect(result).toMatchObject({ ok: true, value: { sha256: stored.escrow.sha256 } });
  });

  it("[AC-M1.5.F01-03] a stored file changed on disk is refused", async () => {
    if (!service || !stored) throw new Error("database not ready");
    const path = join(storageDir, stored.escrow.storageKey);
    await chmod(path, 0o644);
    await writeFile(path, "changed");
    for (const result of [
      await service.getDeployableArtifact(ctx, m1Ids.escrowArtifact),
      await service.get(ctx, m1Ids.escrowArtifact),
    ]) {
      expect(result).toMatchObject({
        ok: false,
        error: { category: "ineligible", code: "M1_ARTIFACT_INTEGRITY_FAILED" },
      });
    }
    // Other artifacts are not affected.
    expect(await service.get(ctx, m1Ids.mockArtifact)).toMatchObject({ ok: true });
  });
});
