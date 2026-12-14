// Real provider rows for the governance migration tests. Each caller rolls back its transaction.
import type {
  CommitSha,
  m4,
  PipelineConfigVersionId,
  ProjectId,
  RunId,
  UserId,
} from "@chainops/contracts";
import { eq } from "drizzle-orm";
import { pipelineConfigs } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-configs.table.js";
import { pipelineRuns } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { pipelineStages } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-stages.table.js";
import { projects } from "../../../src/modules/m5-platform/infra/tables/projects.table.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { fx } from "../fixtures/index.js";
import { seedTenancy } from "../m5/permission-real.js";
import { m1Ids, run128Evidence } from "../stand-ins/m1/index.js";
import { STAND_IN_CORRELATION_ID } from "../stand-ins/m5/index.js";
import { seedRun128 } from "./runs.js";

interface FixtureRun {
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly branch: string;
  readonly commitSha: CommitSha;
}

export async function seedGovernanceRuns(
  tx: Tx,
): Promise<Record<"first" | "next" | "fix" | "reappearance" | "other", FixtureRun>> {
  await seedTenancy(tx);
  await seedRun128(tx);
  const secondProjectId = "019ae000-0000-7000-8000-000000000998" as ProjectId;
  await tx.insert(projects).values({
    id: secondProjectId,
    organizationId: fx.org.chainOpsTeam.id,
    name: "Governance Fixtures",
    framework: "hardhat",
    createdByUserId: fx.user.pm.id,
  });

  const [secondConfig] = await tx
    .insert(pipelineConfigs)
    .values({
      projectId: secondProjectId,
      version: 1,
      rootDirectory: "./",
      installCommand: "npm ci",
      buildCommand: "npm run build",
      testCommand: "npm test",
      createdByUserId: fx.user.pm.id,
    })
    .returning({ id: pipelineConfigs.id });
  if (!secondConfig) throw new Error("Expected a second project config");

  async function insertRun(
    projectId: ProjectId,
    configVersionId: PipelineConfigVersionId,
    runNumber: number,
  ) {
    const [run] = await tx
      .insert(pipelineRuns)
      .values({
        projectId,
        configVersionId,
        runNumber,
        trigger: "manual",
        status: "finished",
        outcome: "passed",
        branch: run128Evidence.branch,
        commitSha: run128Evidence.commitSha,
        correlationId: STAND_IN_CORRELATION_ID,
      })
      .returning({ runId: pipelineRuns.id, projectId: pipelineRuns.projectId });
    if (!run) throw new Error("Expected a run");
    return { ...run, branch: run128Evidence.branch, commitSha: run128Evidence.commitSha };
  }

  return {
    first: {
      runId: m1Ids.run128,
      projectId: fx.project.chainVault.id,
      branch: run128Evidence.branch,
      commitSha: run128Evidence.commitSha,
    },
    // Keep M4 fixture run numbers separate from the shared M1 examples.
    next: await insertRun(fx.project.chainVault.id, m1Ids.configV1, 9001),
    fix: await insertRun(fx.project.chainVault.id, m1Ids.configV1, 9002),
    reappearance: await insertRun(fx.project.chainVault.id, m1Ids.configV1, 9003),
    other: await insertRun(secondProjectId, secondConfig.id, 1),
  };
}

export async function deleteGovernanceFixtureRun(tx: Tx, id: RunId) {
  await tx.delete(pipelineRuns).where(eq(pipelineRuns.id, id));
}

/** The caller seeds tenancy and config once, then commits each stage fixture. */
export async function seedSlitherRun(tx: Tx, runNumber: number, ready: boolean): Promise<RunId> {
  const projectId = fx.project.chainVault.id;
  const [run] = await tx
    .insert(pipelineRuns)
    .values({
      projectId,
      configVersionId: m1Ids.configV1,
      runNumber,
      trigger: "manual",
      status: "running",
      branch: "feature/slither",
      commitSha: "a3f9c2e".padEnd(40, "0"),
      correlationId: STAND_IN_CORRELATION_ID,
      toolVersions: { slither: "recorded-version" },
    })
    .returning({ runId: pipelineRuns.id });
  if (!run) throw new Error("Expected a run");
  await tx.insert(pipelineStages).values([
    { projectId, ...run, name: "build", position: 2, status: "passed" },
    { projectId, ...run, name: "test", position: 3, status: ready ? "passed" : "running" },
    { projectId, ...run, name: "slither", position: 4, status: ready ? "running" : "pending" },
  ]);
  return run.runId;
}

export async function setGovernanceFixtureArchived(
  tx: Tx,
  projectId: ProjectId,
  archivedAt: Date | null,
) {
  await tx.update(projects).set({ archivedAt }).where(eq(projects.id, projectId));
}

/** A committed run for approval provider tests and the isolated development fixture. */
export async function setGovernanceFixtureSelfApproval(
  tx: Tx,
  projectId: ProjectId,
  allowSelfApproval: boolean,
) {
  await tx.update(projects).set({ allowSelfApproval }).where(eq(projects.id, projectId));
}

export async function seedApprovalFixtureRun(
  tx: Tx,
  runNumber: number,
  {
    branch = "main",
    outcome = "passed",
    triggeredByUserId = fx.user.developer.id,
  }: { branch?: string; outcome?: "passed" | "policy_blocked"; triggeredByUserId?: UserId } = {},
): Promise<Omit<m4.RunFinalizedSummary, "policyEvaluationId">> {
  const [run] = await tx
    .insert(pipelineRuns)
    .values({
      projectId: fx.project.chainVault.id,
      configVersionId: m1Ids.configV1,
      runNumber,
      branch,
      trigger: "manual",
      triggeredByUserId,
      status: "finished",
      outcome,
      commitSha: run128Evidence.commitSha,
      correlationId: STAND_IN_CORRELATION_ID,
    })
    .returning({ runId: pipelineRuns.id, projectId: pipelineRuns.projectId });
  if (!run) throw new Error("Expected an approval fixture run");
  return { ...run, runNumber, branch, outcome, triggeredByUserId };
}
