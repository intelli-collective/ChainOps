// @provider m4
// @consumers m1 (onRunFinalizedInTx; run lists), m2 (attempt screens), m5 (dashboard, report)
// C-010 run finalization and C-011 governance reads (contracts.d.ts §12; ADR-022 rules 1.2, 3).
import type {
  ApprovalSource,
  ApprovalStatus,
  CallContext,
  IsoUtcString,
  PolicyDecision,
  PolicyEvaluationId,
  ProjectId,
  RunId,
  RunOutcome,
  Tx,
  UserId,
} from "../common/index.js";

/** Facts M1 passes when it writes the outcome (ADR-022 rule 3.1). */
export interface RunFinalizedSummary {
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly runNumber: number;
  readonly outcome: RunOutcome;
  readonly branch: string;
  readonly triggeredByUserId: UserId | null;
  readonly policyEvaluationId: PolicyEvaluationId | null;
}
export interface RunFinalizedResult {
  readonly approvalEntryCreated: boolean;
  readonly approvalStatus: ApprovalStatus | null;
  readonly approvalSource: ApprovalSource | null;
}

/** One run's governance view (ADR-022 rule 1.2). `null` status = never entered approval ("—"). */
export interface RunGovernanceView {
  readonly runId: RunId;
  readonly approvalStatus: ApprovalStatus | null;
  readonly approvalSource: ApprovalSource | null;
  readonly policyDecision: PolicyDecision | null;
  readonly policyVersion: number | null;
  readonly sepoliaEligible: boolean;
  readonly localEligible: boolean;
  readonly closedByReevaluation: boolean;
  readonly decidedAt: IsoUtcString | null;
  readonly decidedByUserId: UserId | null;
}

/**
 * C-010 (onRunFinalizedInTx) / C-011 (getRunGovernance) — Governance hooks and reads.
 * @provider m4  @consumers m1 (onRunFinalizedInTx; run lists), m2 (attempt screens), m5 (dashboard, report)
 * @mode `onRunFinalizedInTx`: sync inside M1's outcome transaction (creates entry, auto-approval,
 *   audit, `run.awaiting_approval`). `getRunGovernance`: sync, batched read.
 */
export interface GovernanceService {
  onRunFinalizedInTx(
    tx: Tx,
    ctx: CallContext,
    summary: RunFinalizedSummary,
  ): Promise<RunFinalizedResult>;
  getRunGovernance(
    ctx: CallContext,
    runIds: ReadonlyArray<RunId>,
  ): Promise<ReadonlyMap<RunId, RunGovernanceView>>;
}
