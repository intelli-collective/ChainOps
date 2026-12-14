// Stand-in for M4's C-010 run finalization and C-011 governance reads (TST-10, TST-11; ADR-022).
// In memory only. The real hook runs inside M1's outcome transaction; the stand-in ignores `tx`
// and records no audit event or notification.
// ASSUMPTION (stand-in rule, not the real policy logic): a `passed` run enters approval as
// `pending_approval`; any other outcome creates no approval entry. Tests that need auto-approval or
// another answer pass `finalize`.
// ASSUMPTION: `getRunGovernance` leaves out runs it does not know (not in scope).
import type { CallContext, m4, RunId, Tx } from "@chainops/contracts";

type GovernanceService = m4.GovernanceService;
type RunFinalizedSummary = m4.RunFinalizedSummary;
type RunFinalizedResult = m4.RunFinalizedResult;
type RunGovernanceView = m4.RunGovernanceView;

/** The view of a run that never entered approval ("—"). */
export function noApprovalView(runId: RunId): RunGovernanceView {
  return {
    runId,
    approvalStatus: null,
    approvalSource: null,
    policyDecision: null,
    policyVersion: null,
    sepoliaEligible: false,
    localEligible: false,
    closedByReevaluation: false,
    decidedAt: null,
    decidedByUserId: null,
  };
}

export interface GovernanceServiceStandInOptions {
  /** Views already known, e.g. an approved run. */
  readonly views?: ReadonlyArray<RunGovernanceView>;
  /** Custom finalization answer; default: see the ASSUMPTION above. */
  readonly finalize?: (summary: RunFinalizedSummary) => RunFinalizedResult;
}

export class GovernanceServiceStandIn implements GovernanceService {
  private readonly views: Map<RunId, RunGovernanceView>;
  private readonly finalized = new Map<RunId, RunFinalizedResult>();
  private readonly finalize: (summary: RunFinalizedSummary) => RunFinalizedResult;
  /** Summaries passed to `onRunFinalizedInTx`, in order. */
  readonly finalizedSummaries: RunFinalizedSummary[] = [];

  constructor(options: GovernanceServiceStandInOptions = {}) {
    this.views = new Map((options.views ?? []).map((view) => [view.runId, view]));
    this.finalize = options.finalize ?? defaultFinalize;
  }

  /** Delivered twice → one effect: the second call returns the first result. */
  onRunFinalizedInTx(
    _tx: Tx,
    _ctx: CallContext,
    summary: RunFinalizedSummary,
  ): Promise<RunFinalizedResult> {
    const known = this.finalized.get(summary.runId);
    if (known) return Promise.resolve(known);
    this.finalizedSummaries.push(summary);
    const result = this.finalize(summary);
    this.finalized.set(summary.runId, result);
    this.views.set(summary.runId, {
      ...noApprovalView(summary.runId),
      approvalStatus: result.approvalStatus,
      approvalSource: result.approvalSource,
    });
    return Promise.resolve(result);
  }

  getRunGovernance(
    _ctx: CallContext,
    runIds: ReadonlyArray<RunId>,
  ): Promise<ReadonlyMap<RunId, RunGovernanceView>> {
    const result = new Map<RunId, RunGovernanceView>();
    for (const runId of runIds) {
      const view = this.views.get(runId);
      if (view) result.set(runId, view);
    }
    return Promise.resolve(result);
  }
}

function defaultFinalize(summary: RunFinalizedSummary): RunFinalizedResult {
  return summary.outcome === "passed" && summary.branch === "main"
    ? { approvalEntryCreated: true, approvalStatus: "pending_approval", approvalSource: null }
    : { approvalEntryCreated: false, approvalStatus: null, approvalSource: null };
}
