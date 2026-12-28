import { m1, m5, type CallContext, type ProjectId, type RunId } from "@chainops/contracts";
import { Inject, Injectable } from "@nestjs/common";
import type { Tx } from "../../../platform/db/database.service.js";
import { ConsistencyError } from "../../../platform/errors/platform.error.js";
import { evaluatePolicyRules } from "../domain/policy-evaluation.js";
import { GovernanceRepository } from "../infra/governance.repository.js";
import { PolicyEvaluationRepository } from "../infra/policy-evaluation.repository.js";
import type { policyVersions } from "../infra/tables/policy-versions.table.js";

export class PendingEvidenceMissing extends Error {}

export type PendingEvidence = ReadonlyMap<RunId, m1.RunEvidence>;

function reevaluationContext(ctx: CallContext, projectId: ProjectId): CallContext {
  if (ctx.actor.kind !== "user" || ctx.projectId !== projectId) {
    throw new ConsistencyError("reevaluation requires the policy editor's project context");
  }
  return {
    ...ctx,
    actor: { kind: "system", component: "m4.reevaluation", onBehalfOfUserId: ctx.actor.userId },
  };
}

@Injectable()
export class ReevaluatePendingService {
  constructor(
    private readonly governance: GovernanceRepository,
    private readonly evaluations: PolicyEvaluationRepository,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
  ) {}

  async prefetch(ctx: CallContext, projectId: ProjectId): Promise<PendingEvidence> {
    const scope = reevaluationContext(ctx, projectId);
    const evidence = new Map<RunId, m1.RunEvidence>();
    for (const runId of await this.governance.findOpenPendingRunIds(projectId)) {
      try {
        const result = await this.runs.getEvidence(scope, runId);
        if (result.ok) evidence.set(runId, result.value);
      } catch {
        // The locked set decides whether this read mattered, after any replay is resolved.
      }
    }
    return evidence;
  }

  async runInTx(
    tx: Tx,
    ctx: CallContext,
    policy: typeof policyVersions.$inferSelect,
    prefetched: PendingEvidence,
  ) {
    const { projectId } = policy;
    const scope = reevaluationContext(ctx, projectId);
    await this.permissions.assertCan(scope, "system.policy.reevaluate", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });

    const reevaluatedRunIds: RunId[] = [];
    const newlyBlockedRunIds: RunId[] = [];
    for (const entry of await this.governance.lockOpenPendingInTx(tx, projectId)) {
      const { runId } = entry;
      const evidence = prefetched.get(runId);
      if (!evidence) throw new PendingEvidenceMissing();
      const scan = await this.evaluations.findStageScanInTx(tx, projectId, runId);
      if (
        evidence.projectId !== projectId ||
        evidence.runId !== runId ||
        evidence.build.status !== "passed" ||
        evidence.tests.status !== "passed" ||
        scan?.status !== "succeeded" ||
        scan.commitSha !== evidence.commitSha ||
        scan.branch !== evidence.branch
      ) {
        throw new ConsistencyError("a pending run is missing its policy stage evidence");
      }

      const { decision, reasons } = evaluatePolicyRules(policy.rules, scan.findingCounts);
      const evaluationId = await this.evaluations.insertReevaluationInTx(tx, {
        runId,
        projectId,
        policyVersionId: policy.id,
        scanId: scan.id,
        decision,
        reasons,
        supersedesEvaluationId: entry.currentPolicyEvaluationId,
      });
      if (!evaluationId) throw new ConsistencyError("the reevaluation insert returned no ID");

      const blocked = decision === "blocked";
      await this.governance.applyReevaluationInTx(tx, entry, evaluationId, blocked);
      reevaluatedRunIds.push(runId);
      if (blocked) newlyBlockedRunIds.push(runId);
    }

    const result = { reevaluatedRunIds, newlyBlockedRunIds };
    await this.audit.recordInTx(tx, scope, {
      action: "m4.policy.pending_reevaluated",
      organizationId: ctx.organizationId,
      projectId,
      resource: { type: "policy_version", id: policy.id },
      detailsSchemaVersion: 1,
      details: { policyVersionId: policy.id, policyVersion: policy.version, ...result },
    });
    return result;
  }
}
