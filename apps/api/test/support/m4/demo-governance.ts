// Policy evidence and a human approval for run #128, so the deployment wizard can select it (#212).
// ASSUMPTION (M4 owner to confirm): rows are written directly, in the shape the gate reads. No
// scan, audit event or job is created.
import { and, eq, max } from "drizzle-orm";
import type { DemoSeedStep } from "../../../scripts/demo-seed/provision.js";
import { policyRulesSchema } from "../../../src/modules/m4-governance/domain/policy-rules.schema.js";
import { policyEvaluations } from "../../../src/modules/m4-governance/infra/tables/policy-evaluations.table.js";
import { policyVersions } from "../../../src/modules/m4-governance/infra/tables/policy-versions.table.js";
import { runApprovals } from "../../../src/modules/m4-governance/infra/tables/run-approvals.table.js";
import { runGovernance } from "../../../src/modules/m4-governance/infra/tables/run-governance.table.js";
import { fx } from "../fixtures/index.js";
import { m1Ids } from "../stand-ins/m1/ids.js";

const projectId = fx.project.chainVault.id;
const runId = m1Ids.run128;

export const demoGovernanceStep: DemoSeedStep = {
  // Any entry for the run counts, so a later decision or re-evaluation is never a conflict.
  async inspect(tx) {
    const entry = await tx
      .select({ runId: runGovernance.runId })
      .from(runGovernance)
      .where(and(eq(runGovernance.runId, runId), eq(runGovernance.projectId, projectId)));
    return entry.length ? "complete" : "empty";
  },
  async insert(tx) {
    const [latest] = await tx
      .select({ version: max(policyVersions.version) })
      .from(policyVersions)
      .where(eq(policyVersions.projectId, projectId));
    const [policy] = await tx
      .insert(policyVersions)
      .values({
        projectId,
        version: (latest?.version ?? 0) + 1,
        rules: policyRulesSchema.parse({
          schemaVersion: 1,
          blockOnSeverities: ["high"],
          reviewOnSeverities: ["medium"],
          extraRules: [],
        }),
        requireHumanApproval: true,
        reevaluatePendingRequested: false,
        createdByUserId: fx.user.pm.id,
      })
      .returning({ id: policyVersions.id });
    if (!policy) throw new Error("Expected a demo policy version");
    const [evaluation] = await tx
      .insert(policyEvaluations)
      .values({
        projectId,
        runId,
        policyVersionId: policy.id,
        decision: "allowed",
        trigger: "stage",
        reasons: [],
      })
      .returning({ id: policyEvaluations.id });
    if (!evaluation) throw new Error("Expected a demo policy evaluation");
    const decidedAt = new Date();
    await tx.insert(runGovernance).values({
      runId,
      projectId,
      approvalStatus: "approved",
      approvalSource: "human",
      currentPolicyEvaluationId: evaluation.id,
      decidedAt,
    });
    await tx.insert(runApprovals).values({
      runId,
      projectId,
      decision: "approved",
      source: "human",
      reviewerUserId: fx.user.pm.id,
      isSelfApproval: false,
      policyVersionId: policy.id,
      createdAt: decidedAt,
    });
  },
};
