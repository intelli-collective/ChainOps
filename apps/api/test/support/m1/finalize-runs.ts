// A run whose outcome M1 has not written yet, with the M4 policy evidence it would carry into
// the finalize call. Lives here so M1's specs never import M4's tables (ADR-001 rule 9).
import type { PolicyDecision, PolicyEvaluationId, RunId, RunTrigger } from "@chainops/contracts";
import { policyRulesSchema } from "../../../src/modules/m4-governance/domain/policy-rules.schema.js";
import { policyEvaluations } from "../../../src/modules/m4-governance/infra/tables/policy-evaluations.table.js";
import { policyVersions } from "../../../src/modules/m4-governance/infra/tables/policy-versions.table.js";
import { pipelineRuns } from "../../../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { fx } from "../fixtures/index.js";
import { m1Ids, run128Evidence } from "../stand-ins/m1/index.js";
import { STAND_IN_CORRELATION_ID } from "../stand-ins/m5/index.js";

const rules = policyRulesSchema.parse({
  schemaVersion: 1,
  blockOnSeverities: ["high"],
  reviewOnSeverities: ["medium"],
  extraRules: [],
});

export interface RunningRunOptions {
  readonly decision: PolicyDecision;
  readonly branch?: string;
  readonly trigger?: RunTrigger;
  readonly commitSha?: string | null;
  readonly policyVersion: number;
}

/** status "running", outcome null: the state just before the outcome transaction. */
export async function seedRunningRunWithPolicy(
  tx: Tx,
  runNumber: number,
  { decision, branch = "main", trigger = "manual", commitSha, policyVersion }: RunningRunOptions,
): Promise<{ runId: RunId; policyEvaluationId: PolicyEvaluationId }> {
  const [run] = await tx
    .insert(pipelineRuns)
    .values({
      projectId: fx.project.chainVault.id,
      configVersionId: m1Ids.configV1,
      runNumber,
      branch,
      trigger,
      triggeredByUserId: fx.user.developer.id,
      status: "running",
      commitSha: commitSha === undefined ? run128Evidence.commitSha : commitSha,
      correlationId: STAND_IN_CORRELATION_ID,
    })
    .returning({ runId: pipelineRuns.id, projectId: pipelineRuns.projectId });
  if (!run) throw new Error("Expected a running fixture run");
  const [policy] = await tx
    .insert(policyVersions)
    .values({
      projectId: run.projectId,
      version: policyVersion,
      rules,
      requireHumanApproval: true,
      reevaluatePendingRequested: false,
      createdByUserId: fx.user.pm.id,
    })
    .returning();
  if (!policy) throw new Error("Expected a policy version");
  const [evaluation] = await tx
    .insert(policyEvaluations)
    .values({
      projectId: run.projectId,
      runId: run.runId,
      policyVersionId: policy.id,
      decision,
      trigger: "stage",
      reasons: decision === "blocked" ? ["High severity finding"] : [],
    })
    .returning();
  if (!evaluation) throw new Error("Expected a policy evaluation");
  return { runId: run.runId, policyEvaluationId: evaluation.id };
}
