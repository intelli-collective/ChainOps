// C-009 Policy stage (#219): apply the release policy to one run and keep the evidence
// (ADR-022 rule 5, ADR-026 rules 2 and 13).
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, m1, type m4, m5, type Result } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import {
  ConsistencyError,
  ForbiddenError,
  PlatformError,
  ResultFailureError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { evaluatePolicyRules } from "../domain/policy-evaluation.js";
import {
  PolicyEvaluationRepository,
  type StoredStageEvaluation,
} from "../infra/policy-evaluation.repository.js";

const notFound = () =>
  new ResultFailureError({
    category: "notFound",
    code: "PLATFORM_NOT_FOUND",
    message: "Run evidence not found.",
  });

const missingEvidence = () =>
  fail<never>("ineligible", "M4_POLICY_EVIDENCE_MISSING", "Policy could not be evaluated.");

function stored(evaluation: StoredStageEvaluation): m4.PolicyStageResult {
  return {
    policyEvaluationId: evaluation.policyEvaluationId,
    decision: evaluation.decision,
    policyVersionId: evaluation.policyVersionId,
    policyVersion: evaluation.policyVersion,
    reasons: evaluation.reasons,
  };
}

@Injectable()
export class PolicyStageService {
  constructor(
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    private readonly database: DatabaseService,
    private readonly evaluations: PolicyEvaluationRepository,
  ) {}

  async evaluate(
    ctx: CallContext,
    { evidence, scanId }: m4.PolicyStageInput,
  ): Promise<Result<m4.PolicyStageResult>> {
    if (ctx.actor.kind !== "system" || ctx.actor.component !== "m1.run-executor") {
      throw new ForbiddenError("SYSTEM_ACTION_NOT_ALLOWED");
    }
    const projectId = ctx.projectId;
    if (!projectId || projectId !== evidence.projectId) throw notFound();
    await this.permissions.assertCan(ctx, "system.run.execute", {
      type: "project",
      id: projectId,
      projectId,
      organizationId: ctx.organizationId,
    });

    const persisted = await this.withDatabase(() => this.runs.getEvidence(ctx, evidence.runId));
    if (!persisted.ok) throw new ResultFailureError(persisted.error);
    const run = persisted.value;
    if (
      run.projectId !== projectId ||
      run.commitSha !== evidence.commitSha ||
      run.branch !== evidence.branch
    ) {
      throw notFound();
    }

    // One stage evaluation per run: a second call returns it, whatever the policy is now.
    const existing = await this.withDatabase(() =>
      this.evaluations.findStage(projectId, run.runId),
    );
    if (existing) {
      if (existing.scanId !== scanId) throw notFound();
      return ok(stored(existing));
    }

    if (run.build.status !== "passed" || run.tests.status !== "passed") return missingEvidence();
    const scan = await this.withDatabase(() => this.evaluations.findScan(projectId, scanId));
    if (
      !scan ||
      scan.runId !== run.runId ||
      scan.commitSha !== run.commitSha ||
      scan.branch !== run.branch ||
      scan.status !== "succeeded"
    ) {
      return missingEvidence();
    }
    // The version current now, at Policy-stage start, is the bound one (ADR-022 rule 5.1).
    const policy = await this.withDatabase(() => this.evaluations.currentPolicy(projectId));
    if (!policy) return missingEvidence();

    const { decision, reasons } = evaluatePolicyRules(policy.rules, scan.findingCounts);
    await this.withDatabase(() =>
      this.evaluations.insertStage({
        runId: run.runId,
        projectId,
        policyVersionId: policy.id,
        scanId,
        decision,
        reasons,
      }),
    );
    // Read back, so a concurrent delivery and this one return the same row.
    const saved = await this.withDatabase(() => this.evaluations.findStage(projectId, run.runId));
    if (!saved || saved.scanId !== scanId) {
      throw new ConsistencyError("re-read of the just-written stage evidence doesn't match");
    }
    return ok(stored(saved));
  }

  private async withDatabase<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
  }
}
