// Read queries for the deploy wizard steps 1 and 2 (T-M2 / F-08, #209, ADR-022 r8, BE-12).
import { Inject, Injectable } from "@nestjs/common";
import {
  type ApprovalSource,
  type ApprovalStatus,
  type CallContext,
  type GateDenialReason,
  type IsoUtcString,
  m1,
  m4,
  m5,
  type PolicyDecision,
  type ProjectId,
  type Reason,
  type ReasonCode,
  type Result,
  type RunId,
  type UserId,
  type WeiString,
} from "@chainops/contracts";
import { fail, ok } from "../../../platform/errors/result.js";

export interface TargetEligibility {
  readonly allowed: boolean;
  readonly denialReasons: ReadonlyArray<Reason<GateDenialReason>>;
}

export interface RunEligibilityItem {
  readonly runId: RunId;
  readonly approvalStatus: ApprovalStatus | null;
  readonly approvalSource: ApprovalSource | null;
  readonly approvedAt: IsoUtcString | null;
  readonly approverUserId: UserId | null;
  readonly policyDecision: PolicyDecision | null;
  readonly policyVersion: number | null;
  readonly targets: {
    readonly local_hardhat: TargetEligibility;
    readonly sepolia: TargetEligibility;
  };
}

export interface DeploymentEligibilityResponse {
  readonly runs: ReadonlyArray<RunEligibilityItem>;
}

export interface WizardEnvironmentOption extends m1.EnvironmentDescriptor {
  readonly balanceWei: WeiString | null;
  readonly balanceReadAt: IsoUtcString | null;
}

export interface DeploymentOptionsResponse {
  readonly runId: RunId;
  readonly artifacts: ReadonlyArray<m1.ArtifactRef>;
  readonly environments: ReadonlyArray<WizardEnvironmentOption>;
}

function toTargetEligibility(res: Result<m4.GateAnswer>): TargetEligibility {
  if (!res.ok) {
    // Fail closed: a gate error is never "allowed" (ADR-022 r8).
    return {
      allowed: false,
      denialReasons: [{ code: "POLICY_BLOCKED", message: res.error.message }],
    };
  }
  return {
    allowed: res.value.allowed,
    denialReasons: res.value.denialReasons,
  };
}

@Injectable()
export class WizardQueryService {
  constructor(
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m4.DEPLOYMENT_GATE) private readonly gate: m4.DeploymentGate,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m1.ENVIRONMENT_READ_SERVICE) private readonly environments: m1.EnvironmentReadService,
  ) {}

  async getEligibility(
    ctx: CallContext,
    projectId: ProjectId,
    runIds: ReadonlyArray<RunId>,
  ): Promise<Result<DeploymentEligibilityResponse>> {
    await this.permissions.assertCan(ctx, "deployment.request", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
    });

    if (runIds.length === 0) {
      return ok({ runs: [] });
    }

    const uniqueIds = [...new Set(runIds)];
    const summaries = await this.runs.getRunSummaries(ctx, uniqueIds);
    const inScopeIds = uniqueIds.filter((id) => summaries.get(id)?.projectId === projectId);

    const items = await Promise.all(
      inScopeIds.map(async (runId): Promise<RunEligibilityItem> => {
        const [localRes, sepoliaRes] = await Promise.all([
          this.gate
            .checkRunForTarget(ctx, { runId, targetNetwork: "local_hardhat" })
            .catch(() =>
              fail<ReasonCode>("ineligible", "M2_PREFLIGHT_FAILED", "Deployment gate unavailable."),
            ),
          this.gate
            .checkRunForTarget(ctx, { runId, targetNetwork: "sepolia" })
            .catch(() =>
              fail<ReasonCode>("ineligible", "M2_PREFLIGHT_FAILED", "Deployment gate unavailable."),
            ),
        ]);

        const meta = localRes.ok ? localRes.value : sepoliaRes.ok ? sepoliaRes.value : null;
        return {
          runId,
          approvalStatus: meta?.approvalStatus ?? null,
          approvalSource: meta?.approvalSource ?? null,
          approvedAt: meta?.approvedAt ?? null,
          approverUserId: meta?.approverUserId ?? null,
          policyDecision: meta?.policyDecision ?? null,
          policyVersion: meta?.policyVersion ?? null,
          targets: {
            local_hardhat: toTargetEligibility(localRes),
            sepolia: toTargetEligibility(sepoliaRes),
          },
        };
      }),
    );

    return ok({ runs: items });
  }

  async getOptions(
    ctx: CallContext,
    projectId: ProjectId,
    runId: RunId,
  ): Promise<Result<DeploymentOptionsResponse>> {
    await this.permissions.assertCan(ctx, "deployment.request", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
    });

    const summaries = await this.runs.getRunSummaries(ctx, [runId]);
    const summary = summaries.get(runId);
    if (!summary || summary.projectId !== projectId) {
      return fail("notFound", "PLATFORM_NOT_FOUND", "Run not found.");
    }

    const [artifactsRes, envs] = await Promise.all([
      this.artifacts.listForRun(ctx, runId),
      this.environments.listForProject(ctx, projectId),
    ]);
    if (!artifactsRes.ok) return artifactsRes;

    // Balance reads call the RPC strictly outside any DB transaction (BE-12).
    const environments: ReadonlyArray<WizardEnvironmentOption> = await Promise.all(
      envs.map(async (env) => {
        const bal = await this.environments.getBalance(ctx, env.id).catch(() => null);
        return {
          ...env,
          balanceWei: bal?.ok ? (bal.value.balanceWei.toString() as WeiString) : null,
          balanceReadAt: bal?.ok ? bal.value.readAt : null,
        };
      }),
    );

    return ok({
      runId,
      artifacts: artifactsRes.value,
      environments,
    });
  }
}
