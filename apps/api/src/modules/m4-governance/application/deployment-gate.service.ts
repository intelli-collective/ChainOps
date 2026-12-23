import {
  type CallContext,
  type GateDenialReason,
  m1,
  m4,
  type Result,
  type RunId,
} from "@chainops/contracts";
import { Inject, Injectable } from "@nestjs/common";
import {
  ConsistencyError,
  PlatformError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { gateDenialReasons } from "../domain/gate-decision.js";

const messages: Record<GateDenialReason, string> = {
  NO_APPROVAL_ENTRY: "The run has no approval entry.",
  NOT_RELEASE_BRANCH: "Only runs on the main branch can be deployed.",
  POLICY_BLOCKED: "The release policy blocks this run.",
  POLICY_EVALUATION_MISSING: "The run has no policy evaluation.",
  APPROVAL_PENDING: "The run is waiting for approval.",
  APPROVAL_REJECTED: "The run was rejected.",
  AUTO_APPROVAL_LOCAL_ONLY: "Automatic approval allows Local Hardhat only.",
};

/**
 * C-013. Reads the validated C-011 view on every call (no cache, no writes, no audit, no network).
 * Contradictory evidence surfaces as ConsistencyError (#523: a bug, not a dependency outage), so
 * it can never allow a deploy.
 */
@Injectable()
export class DeploymentGateService implements m4.DeploymentGate {
  constructor(
    @Inject(m4.GOVERNANCE_SERVICE) private readonly governance: m4.GovernanceService,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
  ) {}

  async checkRunForTarget(
    ctx: CallContext,
    input: { readonly runId: RunId; readonly targetNetwork: m4.GateTarget },
  ): Promise<Result<m4.GateAnswer>> {
    try {
      return await this.check(ctx, input.runId, input.targetNetwork);
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
  }

  private async check(
    ctx: CallContext,
    runId: RunId,
    target: m4.GateTarget,
  ): Promise<Result<m4.GateAnswer>> {
    const notFound = (): Result<never> => fail("notFound", "PLATFORM_NOT_FOUND", "Run not found.");
    if (ctx.projectId === undefined) return notFound();
    // ASSUMPTION: a run's project and branch never change, so this C-007 read may differ in time from
    // the one inside C-011. If that is wrong, a branch change between the reads could mis-report it.
    const run = (await this.runs.getRunSummaries(ctx, [runId])).get(runId);
    if (!run || run.projectId !== ctx.projectId) return notFound();
    // C-011 reads governance rows first and refuses contradictory evidence. It also hides a run in
    // a deleted project or another organization, so an absent view with a visible run is not found.
    const views = await this.governance.getRunGovernance(ctx, [runId]);
    const view = views.get(runId);
    if (view === undefined) return notFound();

    const reasons = gateDenialReasons(run.branch, target, view);
    const allowed = reasons.length === 0;
    // Invariant: allowed must agree with C-011's eligibility flags, or the evidence is not trusted.
    const eligible = target === "sepolia" ? view.sepoliaEligible : view.localEligible;
    if (allowed !== eligible && run.branch === "main") {
      throw new ConsistencyError("gate denial reasons disagree with C-011's eligibility flags");
    }

    const approved = view.approvalStatus === "approved";
    return ok({
      allowed,
      approvalStatus: view.approvalStatus,
      approvalSource: view.approvalSource,
      approvedAt: approved ? view.decidedAt : null,
      approverUserId: approved ? view.decidedByUserId : null,
      policyDecision: view.policyDecision,
      policyVersion: view.policyVersion,
      denialReasons: reasons.map((code) => ({ code, message: messages[code] })),
    });
  }
}
