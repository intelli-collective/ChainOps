// The Policy Decision page's read (#219): the run's newest evaluation and the evidence behind it.
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, m1, m4, m5, type ProjectId, type RunId } from "@chainops/contracts";
import { PlatformError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import type { RunPolicyResponse } from "../http/run-policy.schema.js";
import { PolicyEvaluationRepository } from "../infra/policy-evaluation.repository.js";
import { assertRunVisible } from "./run-visibility.js";

@Injectable()
export class RunPolicyQueryService {
  constructor(
    @Inject(m4.SCAN_READ_SERVICE) private readonly scans: m4.ScanReadService,
    @Inject(m1.RUN_READ_SERVICE) readonly runs: m1.RunReadService,
    @Inject(m5.PERMISSION_SERVICE) readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) readonly projects: m5.ProjectLifecycleService,
    private readonly evaluations: PolicyEvaluationRepository,
  ) {}

  async get(ctx: CallContext, projectId: ProjectId, runId: RunId): Promise<RunPolicyResponse> {
    await assertRunVisible(this, ctx, projectId, runId);
    let evaluation;
    try {
      evaluation = await this.evaluations.findLatest(projectId, runId);
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
    if (!evaluation) return { evaluation: null };
    const evidence = await this.runs.getEvidence(ctx, runId);
    if (!evidence.ok) throw toProblem(evidence.error);
    const scan = await this.scans.getForRun(ctx, runId);
    return {
      evaluation: {
        policyEvaluationId: evaluation.policyEvaluationId,
        decision: evaluation.decision,
        reasons: [...evaluation.reasons],
        policyVersion: evaluation.policyVersion,
        blockOnSeverities: evaluation.rules.blockOnSeverities,
        reviewOnSeverities: evaluation.rules.reviewOnSeverities,
        requireHumanApproval: evaluation.requireHumanApproval,
        evaluatedAt: evaluation.evaluatedAt.toISOString(),
        compilerVersions: [...evidence.value.build.compilerVersions],
        tests: { passed: evidence.value.tests.passed, failed: evidence.value.tests.failed },
        findingCounts: scan?.findingCounts ?? null,
        slitherVersion: scan?.slitherVersion ?? null,
      },
    };
  }
}
