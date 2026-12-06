import type { PipelineConfigVersionId, ProjectId } from "@chainops/contracts";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { expect, it } from "vitest";
import { startTestDatabase } from "../../../../../test/support/db/global-setup.js";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../../test/support/m5/permission-real.js";
import { userCtx } from "../../../../../test/support/stand-ins/m5/index.js";
import { createDatabasePool } from "../../../../platform/db/database.pool.js";
import type { Tx } from "../../../../platform/db/database.service.js";
import { STAGE_ORDER } from "../../domain/run-status.js";
import { nextRunNumberInTx } from "../run-number.repository.js";
import { artifacts } from "./artifacts.table.js";
import { pipelineConfigs } from "./pipeline-configs.table.js";
import { pipelineRuns } from "./pipeline-runs.table.js";
import { pipelineStages } from "./pipeline-stages.table.js";

const projectId = fx.project.chainVault.id;
const creatorId = fx.user.pm.id;
const ctx = { ...userCtx(creatorId), projectId };

async function seedRun(tx: Tx) {
  await seedTenancy(tx);
  const [config] = await tx
    .insert(pipelineConfigs)
    .values({
      projectId,
      version: 1,
      rootDirectory: "./",
      installCommand: "npm ci",
      buildCommand: "npx hardhat compile",
      testCommand: "npx hardhat test",
      createdByUserId: creatorId,
    })
    .returning();
  if (!config) throw new Error("Expected a config");
  return insertRun(tx, config.id);
}

async function insertRun(tx: Tx, configVersionId: PipelineConfigVersionId) {
  const runNumber = await nextRunNumberInTx(tx, ctx);
  const [run] = await tx
    .insert(pipelineRuns)
    .values({
      projectId,
      runNumber,
      trigger: "manual",
      branch: "main",
      configVersionId,
      correlationId: ctx.correlationId,
      triggeredByUserId: creatorId,
    })
    .returning();
  if (!run) throw new Error("Expected a run");
  return run;
}

it("[AC-M1.4.F02] stores a run, ordered stages, and artifact evidence", () =>
  withRollbackTx(async (tx) => {
    const run = await seedRun(tx);
    expect(run).toMatchObject({ status: "queued", outcome: null, runNumber: 1 });
    const stages = await tx
      .insert(pipelineStages)
      .values(
        STAGE_ORDER.map((name, index) => ({
          projectId,
          runId: run.id,
          name,
          position: index + 1,
        })),
      )
      .returning();
    expect(stages.map(({ position, name, status }) => [position, name, status])).toEqual(
      STAGE_ORDER.map((name, index) => [index + 1, name, "pending"]),
    );
    const [artifact] = await tx
      .insert(artifacts)
      .values({
        projectId,
        runId: run.id,
        contractName: "Escrow",
        sourceFile: "contracts/Escrow.sol",
        kind: "deployable",
        storageKey: "artifact-fixture",
        sha256: "a".repeat(64),
        sizeBytes: 8,
        compilerVersion: "0.8.28",
        compilerSettings: {},
      })
      .returning();
    expect(artifact).toMatchObject({ runId: run.id, projectId, kind: "deployable" });
  }));

it("[AC-M1.4.F02] PostgreSQL refuses to replace or clear an outcome before and after finish", () =>
  withRollbackTx(async (tx) => {
    const run = await seedRun(tx);
    const where = eq(pipelineRuns.id, run.id);
    await tx.update(pipelineRuns).set({ status: "running", outcome: "test_failed" }).where(where);
    for (const outcome of ["passed", null] as const) {
      await expect(
        tx.transaction(async (savepoint) => {
          await savepoint.update(pipelineRuns).set({ outcome }).where(where);
        }),
      ).rejects.toMatchObject({
        cause: { code: "23514", constraint: "pipeline_runs_outcome_once" },
      });
    }
    await tx.update(pipelineRuns).set({ status: "finished" }).where(where);
    await expect(
      tx.transaction(async (savepoint) => {
        await savepoint.update(pipelineRuns).set({ outcome: "passed" }).where(where);
      }),
    ).rejects.toMatchObject({ cause: { code: "23514", constraint: "pipeline_runs_outcome_once" } });
    const [saved] = await tx.select().from(pipelineRuns).where(where);
    expect(saved).toMatchObject({ status: "finished", outcome: "test_failed" });
  }));

it("[FR-M1-051] allocates per project starting at one", () =>
  withRollbackTx(async (tx) => {
    const run = await seedRun(tx);
    expect(run.runNumber).toBe(1);
    expect(await nextRunNumberInTx(tx, ctx)).toBe(2);
    const otherProjectId = "019ae000-0000-7000-8000-000000000302" as ProjectId;
    expect(await nextRunNumberInTx(tx, { ...ctx, projectId: otherProjectId })).toBe(1);
  }));

it("[FR-M1-051] serializes concurrent inserts and reuses a rolled-back number", async () => {
  const isolated = await startTestDatabase();
  const pool = createDatabasePool("worker", isolated.databaseUrl);
  const db = drizzle({ client: pool, casing: "snake_case" });
  try {
    const first = await db.transaction((tx) => seedRun(tx as Tx));
    const allStarted = Promise.withResolvers<void>();
    const concurrentInserts = 4;
    let started = 0;
    const contenders = Array.from({ length: concurrentInserts }, () =>
      db
        .transaction(async (tx) => {
          // Each contender holds its own connection before any of them starts allocating.
          started += 1;
          if (started === concurrentInserts) allStarted.resolve();
          await allStarted.promise;
          return insertRun(tx as Tx, first.configVersionId);
        })
        .finally(() => allStarted.resolve()),
    );
    const inserted = await Promise.all(contenders);
    expect(inserted.map((run) => run.runNumber).sort((a, b) => a - b)).toEqual([2, 3, 4, 5]);

    const abort = new Error("Roll back the allocated run");
    await expect(
      db.transaction(async (tx) => {
        const run = await insertRun(tx as Tx, first.configVersionId);
        expect(run.runNumber).toBe(6);
        throw abort;
      }),
    ).rejects.toBe(abort);
    const retried = await db.transaction((tx) => insertRun(tx as Tx, first.configVersionId));
    expect(retried.runNumber).toBe(6);
  } finally {
    await pool.end().finally(() => isolated.stop());
  }
}, 120_000);
