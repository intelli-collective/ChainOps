// @provider m4
// @consumers m1 (run job only)
// C-009 Slither and Policy stage calls (contracts.d.ts §12; ADR-026 rule 13, DEC-M1-004).
import type {
  CallContext,
  PolicyDecision,
  PolicyEvaluationId,
  PolicyVersionId,
  Result,
  ScanFailureReason,
  ScanId,
} from "../common/index.js";
import type { RunEvidence } from "../m1/runs.js";
import type { RunSandbox } from "../m1/sandbox.js";

export interface FindingCounts {
  readonly high: number;
  readonly medium: number;
  readonly low: number;
  readonly informational: number;
  readonly optimization: number;
}
export interface SlitherStageResult {
  readonly scanId: ScanId;
  readonly status: "succeeded" | "failed";
  readonly failureReason?: ScanFailureReason;
  readonly findingCounts: FindingCounts;
}
export interface PolicyStageInput {
  readonly evidence: RunEvidence;
  readonly scanId: ScanId;
}
export interface PolicyStageResult {
  readonly policyEvaluationId: PolicyEvaluationId;
  readonly decision: PolicyDecision;
  readonly policyVersionId: PolicyVersionId;
  readonly policyVersion: number;
  readonly reasons: ReadonlyArray<string>;
}

/**
 * C-009 — Slither and Policy stage calls (ADR-026 rule 13; DEC-M1-004 = direct call).
 * Idempotent per run: a second call returns the stored result. Infrastructure failure → UnavailableError.
 * @provider m4  @consumers m1 (run job only)
 * @mode sync, in-process, inside the M1 run job (worker), outside any DB transaction held by M1.
 */
export interface StageService {
  runSlither(
    ctx: CallContext,
    sandbox: RunSandbox,
    evidence: RunEvidence,
  ): Promise<SlitherStageResult>;
  /** Binds the policy version current at Policy-stage start (ADR-022 rule 5.1). Missing evidence → M4_POLICY_EVIDENCE_MISSING. */
  evaluatePolicy(ctx: CallContext, input: PolicyStageInput): Promise<Result<PolicyStageResult>>;
}
