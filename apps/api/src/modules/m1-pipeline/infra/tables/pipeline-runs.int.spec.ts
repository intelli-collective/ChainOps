import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../../test/support/m5/permission-real.js";
import { userCtx } from "../../../../../test/support/stand-ins/m5/index.js";
import type { Tx } from "../../../../platform/db/database.service.js";
import { STAGE_ORDER } from "../../domain/run-status.js";
import { artifacts } from "./artifacts.table.js";
import { pipelineConfigs } from "./pipeline-configs.table.js";
import { pipelineRuns } from "./pipeline-runs.table.js";
import { pipelineStages } from "./pipeline-stages.table.js";

const projectId = fx.project.chainVault.id;
const creatorId = fx.user.pm.id;
const ctx = userCtx(creatorId);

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
  const [run] = await tx
    .insert(pipelineRuns)
    .values({
      projectId,
      runNumber: 1,
      trigger: "manual",
      branch: "main",
      configVersionId: config.id,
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
