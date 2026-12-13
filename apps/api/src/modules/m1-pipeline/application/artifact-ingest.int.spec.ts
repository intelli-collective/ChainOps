// Artifact ingestion (ADR-015 rule 11, ADR-026 rule 6): the Build archive in, stored files and rows
// out, all or nothing. Own database, because the rows are committed.
import { ConfigService } from "@nestjs/config";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { hardhatArtifactEntries } from "../../../../test/support/m1/hardhat-artifacts.js";
import { seedRun128, seedRun129 } from "../../../../test/support/m1/runs.js";
import { makeTar } from "../../../../test/support/m1/tar.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ArtifactsRepository } from "../infra/artifacts.repository.js";
import { FilesystemArtifactStore } from "../infra/artifact-store.fs.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { ArtifactIngestService } from "./artifact-ingest.service.js";
import { ArtifactReadServiceImpl } from "./artifact-read.service.js";

const PROJECT_ID = fx.project.chainVault.id;
const RUN_ID = m1Ids.run129;
const ctx = userCtx(fx.user.developer.id);

const contracts = [
  { sourceName: "contracts/Escrow.sol", contractName: "Escrow" },
  { sourceName: "contracts/mocks/MockToken.sol", contractName: "MockToken" },
  { sourceName: "contracts/IEscrow.sol", contractName: "IEscrow", bytecode: "0x" },
];

describe("ArtifactIngestService (real, own database)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let db: DatabaseService;
  let storageDir = "";
  let ingest: ArtifactIngestService;
  let reads: ArtifactReadServiceImpl;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    storageDir = await mkdtemp(join(tmpdir(), "chainops-ingest-"));
    const config = new ConfigService({
      CHAINOPS_STORAGE_DIR: storageDir,
      CHAINOPS_RUN_ARTIFACTS_MAX_MB: 50,
      CHAINOPS_RUN_ARTIFACT_FILE_MAX_MB: 10,
      CHAINOPS_RUN_ARTIFACT_MAX_FILES: 2000,
    });
    const store = new FilesystemArtifactStore(config);
    db = new DatabaseService("api");
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedRun128(tx);
      await seedRun129(tx);
    });
    const repository = new ArtifactsRepository();
    ingest = new ArtifactIngestService(db, repository, store, config);
    reads = new ArtifactReadServiceImpl(db, repository, new RunsRepository(), store);
  });

  afterAll(async () => {
    try {
      await db?.onApplicationShutdown();
    } finally {
      await database?.stop();
      await rm(storageDir, { recursive: true, force: true });
    }
  });

  const filesOnDisk = async () =>
    readdir(join(storageDir, "artifacts", PROJECT_ID)).catch(() => [] as string[]);

  it("[AC-M1.5.F01-02] a symlink in the archive is refused and nothing is stored", async () => {
    const tar = makeTar([
      ...hardhatArtifactEntries(contracts),
      { path: "artifacts/contracts/Escrow.sol/Link.json", type: "2", linkName: "/etc/passwd" },
    ]);
    expect(await ingest.ingestFromTar(PROJECT_ID, RUN_ID, tar)).toMatchObject({
      ok: false,
      reason: "unsafe_archive",
    });
    expect(await filesOnDisk()).toEqual([]);
    expect(await reads.listForRun(ctx, RUN_ID)).toMatchObject({ ok: true, value: [] });
  });

  it("[AC-M1.5.F01-02] a broken artifact stores no record at all (rule 6.4)", async () => {
    const entries = hardhatArtifactEntries(contracts).map((entry) =>
      entry.path.endsWith("MockToken.json") ? { ...entry, content: "not json" } : entry,
    );
    expect(await ingest.ingestFromTar(PROJECT_ID, RUN_ID, makeTar(entries))).toMatchObject({
      ok: false,
      reason: "unreadable_artifact",
    });
    expect(await reads.listForRun(ctx, RUN_ID)).toMatchObject({ ok: true, value: [] });
  });

  it("[AC-M1.5.F01-01] stores each contract with its SHA-256 and Kind, even when ingested twice at once", async () => {
    const tar = makeTar(hardhatArtifactEntries(contracts));
    const both = await Promise.all([
      ingest.ingestFromTar(PROJECT_ID, RUN_ID, tar),
      ingest.ingestFromTar(PROJECT_ID, RUN_ID, tar),
    ]);
    // One call inserted, the other found its rows: no unique-key error, one set of rows.
    expect(both.map((r) => r.ok && r.reused).sort()).toEqual([false, true]);
    const result = both.find((r) => r.ok && !r.reused);
    if (!result?.ok) throw new Error("expected one inserting call");
    expect(result.artifacts.map((a) => [a.contractName, a.kind])).toEqual(
      expect.arrayContaining([
        ["Escrow", "deployable"],
        ["MockToken", "test_only"],
      ]),
    );
    expect(result.artifacts).toHaveLength(2); // IEscrow has empty bytecode: not stored (rule 6.3)
    for (const artifact of result.artifacts) {
      expect(artifact.sha256).toMatch(/^[0-9a-f]{64}$/);
      const detail = await reads.get(ctx, artifact.artifactId);
      expect(detail).toMatchObject({ ok: true, value: { compilerVersion: "0.8.28" } });
    }
    const escrow = result.artifacts.find((a) => a.contractName === "Escrow");
    const deployable = await reads.getDeployableArtifact(ctx, escrow?.artifactId as never);
    expect(deployable).toMatchObject({ ok: true, value: { sha256: escrow?.sha256 } });
  });

  it("[AC-M1.5.F01-03] delivered twice: the second call reuses the rows", async () => {
    const before = await reads.listForRun(ctx, RUN_ID);
    const again = await ingest.ingestFromTar(
      PROJECT_ID,
      RUN_ID,
      makeTar(hardhatArtifactEntries(contracts)),
    );
    expect(again).toMatchObject({ ok: true, reused: true });
    expect(await reads.listForRun(ctx, RUN_ID)).toEqual(before);
  });
});
