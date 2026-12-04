// @provider m4
// @consumers m2 (preflight, pre-sign re-check), m1 (signer check)
// C-013 deployment-gate query (contracts.d.ts §12; ADR-022 rule 8).
import type {
  ApprovalSource,
  ApprovalStatus,
  CallContext,
  IsoUtcString,
  Network,
  PolicyDecision,
  Reason,
  Result,
  RunId,
  UserId,
} from "../common/index.js";
import type { GateDenialReason } from "../errors/index.js";

export type GateTarget = Network;
export interface GateAnswer {
  readonly allowed: boolean;
  readonly approvalStatus: ApprovalStatus | null;
  readonly approvalSource: ApprovalSource | null;
  readonly approvedAt: IsoUtcString | null;
  readonly approverUserId: UserId | null;
  readonly policyDecision: PolicyDecision | null;
  readonly policyVersion: number | null;
  readonly denialReasons: ReadonlyArray<Reason<GateDenialReason>>;
}

/**
 * C-013 — Deployment-gate query (ADR-022 rule 8). Persisted rows only; never cached.
 * Governance only; M2 owns the full deployability check.
 * @provider m4  @consumers m2 (preflight and pre-sign re-check), m1 signer (check 3.2-3)
 * @mode sync, in-process, read-only. notFound if the run is not in scope.
 */
export interface DeploymentGate {
  checkRunForTarget(
    ctx: CallContext,
    input: { readonly runId: RunId; readonly targetNetwork: GateTarget },
  ): Promise<Result<GateAnswer>>;
}
