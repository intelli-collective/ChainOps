// Stand-in for M4's C-009 Slither and Policy stage calls (TST-10, TST-11; ADR-026 rule 13).
// In memory only. The test chooses the Slither and Policy answers; the stand-in never runs a tool.
// Idempotent per run like the real service: a second call for the same run returns the first result.
import type { CallContext, m1, m4, Result } from "@chainops/contracts";
import { ok } from "../../../../src/platform/errors/result.js";
import { m4Ids } from "./ids.js";

type StageService = m4.StageService;
type SlitherStageResult = m4.SlitherStageResult;
type PolicyStageInput = m4.PolicyStageInput;
type PolicyStageResult = m4.PolicyStageResult;

/** Default Slither answer: succeeded with no findings. */
export const cleanSlitherResult: SlitherStageResult = {
  scanId: m4Ids.scan(1),
  status: "succeeded",
  findingCounts: { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 },
};

/** Default Policy answer: allowed by policy v1. */
export const allowedPolicyResult: PolicyStageResult = {
  policyEvaluationId: m4Ids.policyEvaluation(1),
  decision: "allowed",
  policyVersionId: m4Ids.policyVersion(1),
  policyVersion: 1,
  reasons: [],
};

export interface StageServiceStandInOptions {
  /** Slither answer for every run. Default: `cleanSlitherResult`. */
  readonly slither?: SlitherStageResult;
  /** Policy answer for every run, success or failure. Default: `ok(allowedPolicyResult)`. */
  readonly policy?: Result<PolicyStageResult>;
}

export class StageServiceStandIn implements StageService {
  private readonly slither: SlitherStageResult;
  private readonly policy: Result<PolicyStageResult>;
  private readonly slitherByRun = new Map<string, SlitherStageResult>();
  private readonly policyByRun = new Map<string, Result<PolicyStageResult>>();
  /** Every call in order, for assertions. */
  readonly calls: Array<{ readonly method: keyof StageService; readonly runId: string }> = [];

  constructor(options: StageServiceStandInOptions = {}) {
    this.slither = options.slither ?? cleanSlitherResult;
    this.policy = options.policy ?? ok(allowedPolicyResult);
  }

  runSlither(
    _ctx: CallContext,
    _sandbox: m1.RunSandbox,
    evidence: m1.RunEvidence,
  ): Promise<SlitherStageResult> {
    this.calls.push({ method: "runSlither", runId: evidence.runId });
    const stored = this.slitherByRun.get(evidence.runId) ?? this.slither;
    this.slitherByRun.set(evidence.runId, stored);
    return Promise.resolve(stored);
  }

  evaluatePolicy(_ctx: CallContext, input: PolicyStageInput): Promise<Result<PolicyStageResult>> {
    const { runId } = input.evidence;
    this.calls.push({ method: "evaluatePolicy", runId });
    const stored = this.policyByRun.get(runId) ?? this.policy;
    this.policyByRun.set(runId, stored);
    return Promise.resolve(stored);
  }
}
