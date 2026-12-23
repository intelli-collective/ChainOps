import type { IsoUtcString, m1, m4 } from "@chainops/contracts";
import { ConsistencyError } from "../../../platform/errors/platform.error.js";
import { mayEnterApproval } from "../domain/approval-initialization.js";
import type { GovernanceEvidence } from "../infra/governance.repository.js";

export function governanceView(
  run: m1.RunSummary,
  evidence: GovernanceEvidence,
): {
  readonly view: m4.RunGovernanceView;
  readonly decisionRecord: GovernanceEvidence["human"];
} {
  const { entry, decision, trigger, version, versionId, requireHumanApproval, system, human } =
    evidence;
  const closedByReevaluation = entry.closedByReevaluationAt !== null;
  const selected = entry.approvalSource === "human" ? human : system;
  const pending = entry.approvalStatus === "pending_approval";

  if (
    entry.projectId !== run.projectId ||
    entry.runId !== run.runId ||
    run.outcome === null ||
    !mayEnterApproval(run.outcome, run.branch) ||
    decision === null ||
    version === null ||
    versionId === null ||
    (closedByReevaluation
      ? decision !== "blocked" ||
        trigger !== "reevaluation" ||
        entry.closedByEvaluationId !== entry.currentPolicyEvaluationId
      : decision === "blocked" || entry.closedByEvaluationId !== null) ||
    (system !== null &&
      (decision !== "allowed" ||
        trigger !== "stage" ||
        requireHumanApproval !== false ||
        system.policyVersionId !== versionId ||
        system.reviewerUserId !== null ||
        system.decision !== "approved")) ||
    (pending
      ? system !== null ||
        human !== null ||
        entry.decidedAt !== null ||
        entry.approvalSource !== null
      : selected === null ||
        entry.approvalSource === null ||
        selected.decision !== entry.approvalStatus ||
        selected.policyVersionId !== versionId ||
        entry.decidedAt === null ||
        entry.decidedAt.getTime() !== selected.createdAt.getTime() ||
        (entry.approvalSource === "system" ? human !== null : selected.reviewerUserId === null))
  ) {
    throw new ConsistencyError("governance evidence disagrees with the stored entry");
  }

  const approved = entry.approvalStatus === "approved";
  const view: m4.RunGovernanceView = {
    runId: run.runId,
    approvalStatus: entry.approvalStatus,
    approvalSource: entry.approvalSource,
    policyDecision: decision,
    policyVersion: version,
    localEligible: approved,
    sepoliaEligible: approved && entry.approvalSource === "human",
    closedByReevaluation,
    decidedAt: (entry.decidedAt?.toISOString() as IsoUtcString | undefined) ?? null,
    decidedByUserId: selected?.reviewerUserId ?? null,
  };
  return { view, decisionRecord: selected };
}
