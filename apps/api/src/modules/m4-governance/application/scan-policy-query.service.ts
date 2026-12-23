// The scan's release policy panel (#538): the current evaluation with the reason it produced,
// the rule outcomes, and earlier evaluations. Policy is read here as its own record; it is never
// inferred from findings or scan status.
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, m5, type ProjectId, type RunId, type ScanId } from "@chainops/contracts";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { ruleOutcomes } from "../domain/policy-outcomes.js";
import type { ScanPolicyResponse } from "../http/project-scans.schema.js";
import { ScanInsightRepository, type StoredEvaluation } from "../infra/scan-insight.repository.js";
import { ProjectScansQueryService } from "./project-scans-query.service.js";

const present = (evaluation: StoredEvaluation) => ({
  policyEvaluationId: evaluation.policyEvaluationId,
  decision: evaluation.decision,
  reasons: [...evaluation.reasons],
  trigger: evaluation.trigger,
  evaluatedAt: evaluation.evaluatedAt.toISOString(),
  policyVersion: evaluation.policyVersion,
  requireHumanApproval: evaluation.requireHumanApproval,
  blockOnSeverities: [...evaluation.rules.blockOnSeverities],
  reviewOnSeverities: [...evaluation.rules.reviewOnSeverities],
  supersedesEvaluationId: evaluation.supersedesEvaluationId,
});

@Injectable()
export class ScanPolicyQueryService {
  constructor(
    private readonly scans: ProjectScansQueryService,
    private readonly insight: ScanInsightRepository,
    @Inject(m5.PERMISSION_SERVICE) readonly permissions: m5.PermissionService,
  ) {}

  async get(ctx: CallContext, projectId: ProjectId, scanId: ScanId): Promise<ScanPolicyResponse> {
    // Visibility and project scoping are checked by the scan read.
    const scan = await this.scans.get(ctx, projectId, scanId);
    let evaluations;
    try {
      evaluations = await this.insight.evaluationsOfRun(projectId, scan.runId as RunId);
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
    // Newest first: the current one is the newest that no later evaluation supersedes.
    const superseded = new Set(evaluations.map((row) => row.supersedesEvaluationId));
    const current = evaluations.find((row) => !superseded.has(row.policyEvaluationId));
    if (!current) return { policy: null };
    return {
      policy: {
        current: {
          ...present(current),
          // Counts exist only for a scan that finished; otherwise there is nothing to apply rules to.
          rules:
            scan.status === "succeeded"
              ? ruleOutcomes(current.rules, scan.findingCounts).map((rule) => ({ ...rule }))
              : null,
        },
        earlier: evaluations
          .filter((row) => row.policyEvaluationId !== current.policyEvaluationId)
          .map(present),
        evidence: {
          runId: scan.runId,
          scanId: scan.scanId,
          commitSha: scan.commitSha,
          branch: scan.branch,
          scanStatus: scan.status,
          findingCounts: scan.findingCounts,
          slitherVersion: scan.slitherVersion,
        },
      },
    };
  }
}
