// Stand-in for M4's C-013 deployment-gate query (TST-10, TST-11; ADR-022 rule 8).
// In memory only. A test sets the answer per run and target: allowed, or denied with any set of
// GateDenialReason codes (all applicable reasons are returned together, rule 8.2).
// A run the stand-in does not know is not in scope → PLATFORM_NOT_FOUND.
import type {
  CallContext,
  GateDenialReason,
  IsoUtcString,
  m4,
  Result,
  RunId,
} from "@chainops/contracts";
import { fx } from "../../fixtures/index.js";
import { fail, ok } from "../../../../src/platform/errors/result.js";

type DeploymentGate = m4.DeploymentGate;
type GateAnswer = m4.GateAnswer;
type GateTarget = m4.GateTarget;

/** An allowed answer: human approval under policy v1. */
export function allowedGateAnswer(overrides: Partial<GateAnswer> = {}): GateAnswer {
  return {
    allowed: true,
    approvalStatus: "approved",
    approvalSource: "human",
    approvedAt: "2026-12-05T10:00:00.000Z" as IsoUtcString,
    approverUserId: fx.user.approverDeveloper.id,
    policyDecision: "allowed",
    policyVersion: 1,
    denialReasons: [],
    ...overrides,
  };
}

/** A denied answer carrying the given reason codes. */
export function deniedGateAnswer(
  reasons: ReadonlyArray<GateDenialReason>,
  overrides: Partial<GateAnswer> = {},
): GateAnswer {
  return {
    allowed: false,
    approvalStatus: null,
    approvalSource: null,
    approvedAt: null,
    approverUserId: null,
    policyDecision: null,
    policyVersion: null,
    denialReasons: reasons.map((code) => ({ code, message: `Gate denied: ${code}` })),
    ...overrides,
  };
}

export class DeploymentGateStandIn implements DeploymentGate {
  private readonly answers = new Map<string, GateAnswer>();
  /** Every query in order, for assertions (M2 calls it at preflight and again before signing). */
  readonly queries: Array<{ readonly runId: RunId; readonly targetNetwork: GateTarget }> = [];

  /** Test helper: allow `runId` on `target`. */
  allow(runId: RunId, target: GateTarget, overrides: Partial<GateAnswer> = {}): this {
    this.answers.set(key(runId, target), allowedGateAnswer(overrides));
    return this;
  }

  /** Test helper: deny `runId` on `target` with these reasons. */
  deny(runId: RunId, target: GateTarget, reasons: ReadonlyArray<GateDenialReason>): this {
    this.answers.set(key(runId, target), deniedGateAnswer(reasons));
    return this;
  }

  checkRunForTarget(
    _ctx: CallContext,
    input: { readonly runId: RunId; readonly targetNetwork: GateTarget },
  ): Promise<Result<GateAnswer>> {
    this.queries.push(input);
    const answer = this.answers.get(key(input.runId, input.targetNetwork));
    return Promise.resolve(
      answer ? ok(answer) : fail("notFound", "PLATFORM_NOT_FOUND", "Run not found."),
    );
  }
}

const key = (runId: RunId, target: GateTarget) => `${runId}:${target}`;
