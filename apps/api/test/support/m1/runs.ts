// Run #128 in the database, matching the M1 stand-in's run #128 (TST-06), so the real C-007
// service and the stand-in pass the same contract suite. Call seedTenancy first.
import { STAGE_ORDER } from "../../../src/modules/m1-pipeline/domain/run-status.js";
import { artifacts } from "../../../src/modules/m1-pipeline/infra/tables/artifacts.table.js";
import { pipelineConfigs } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-configs.table.js";
import { pipelineRuns } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { pipelineStages } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-stages.table.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { fx } from "../fixtures/index.js";
import {
  escrowArtifactRef,
  m1Ids,
  mockArtifactRef,
  run128Evidence,
  run128Summary,
} from "../stand-ins/m1/index.js";
import { STAND_IN_CORRELATION_ID } from "../stand-ins/m5/index.js";

const projectId = fx.project.chainVault.id;

/** Config v1 and finished run #128 with its six stages and two artifacts. */
export async function seedRun128(tx: Tx): Promise<void> {
  await tx.insert(pipelineConfigs).values({
    id: m1Ids.configV1,
    projectId,
    version: 1,
    rootDirectory: "./",
    installCommand: "npm ci",
    buildCommand: "npx hardhat compile",
    testCommand: "npx hardhat test",
    createdByUserId: fx.user.pm.id,
  });
  const createdAt = new Date(run128Summary.createdAt);
  const finishedAt = new Date(run128Summary.finishedAt ?? run128Summary.createdAt);
  await tx.insert(pipelineRuns).values({
    id: m1Ids.run128,
    projectId,
    runNumber: 128,
    trigger: run128Evidence.trigger,
    triggeredByUserId: run128Evidence.triggeredByUserId,
    commitSha: run128Evidence.commitSha,
    branch: run128Evidence.branch,
    configVersionId: m1Ids.configV1,
    status: "finished",
    outcome: "passed",
    testsPassed: run128Evidence.tests.passed,
    testsFailed: run128Evidence.tests.failed,
    toolVersions: run128Evidence.toolVersions,
    buildVariableNames: [...run128Evidence.buildVariableNames],
    correlationId: STAND_IN_CORRELATION_ID,
    createdAt,
    startedAt: createdAt,
    outcomeAt: finishedAt,
    finishedAt,
  });
  await tx.insert(pipelineStages).values(
    STAGE_ORDER.map((name, index) => ({
      projectId,
      runId: m1Ids.run128,
      name,
      position: index + 1,
      status: "passed" as const,
    })),
  );
  await seedRun128Artifacts(tx);
}

/** Add the same canonical artifact metadata without replacing an existing run's evidence. */
export async function seedRun128Artifacts(tx: Tx): Promise<void> {
  await tx.insert(artifacts).values(
    [escrowArtifactRef, mockArtifactRef].map((ref) => ({
      id: ref.artifactId,
      projectId,
      runId: m1Ids.run128,
      contractName: ref.contractName,
      sourceFile: ref.sourcePath,
      kind: ref.kind,
      storageKey: `artifact-fixture-${ref.contractName}`,
      sha256: ref.sha256,
      sizeBytes: 8,
      compilerVersion: "0.8.28",
      compilerSettings: {},
    })),
  );
}

/** Queued run #129 on a feature branch: no SHA, no stages yet. */
export async function seedRun129(tx: Tx): Promise<void> {
  await tx.insert(pipelineRuns).values({
    id: m1Ids.run129,
    projectId,
    runNumber: 129,
    trigger: "manual",
    triggeredByUserId: fx.user.developer.id,
    branch: "feature/escrow-fees",
    configVersionId: m1Ids.configV1,
    correlationId: STAND_IN_CORRELATION_ID,
  });
}
