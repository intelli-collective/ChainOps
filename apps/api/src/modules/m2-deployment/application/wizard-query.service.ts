// Read queries for the deploy wizard steps 1 and 2 (T-M2 / F-08, #209, ADR-022 r8, BE-12).
import { Inject, Injectable } from "@nestjs/common";
import {
  type ApprovalSource,
  type ArtifactId,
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
  type Result,
  type RunId,
  type UserId,
  type WeiString,
} from "@chainops/contracts";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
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

function toTargetEligibility(answer: m4.GateAnswer, runPassed: boolean): TargetEligibility {
  return {
    allowed: runPassed && answer.allowed,
    denialReasons: answer.denialReasons,
  };
}

/** The constructor of one artifact, for the wizard's Parameters step (#212). */
export interface ConstructorInputsResponse {
  readonly artifactId: ArtifactId;
  readonly contractName: string;
  readonly payable: boolean;
  readonly inputs: ReadonlyArray<m1.AbiParameter>;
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

    const itemResults = await Promise.all(
      inScopeIds.map(async (runId): Promise<Result<RunEligibilityItem>> => {
        const [localRes, sepoliaRes] = await Promise.all([
          this.gate
            .checkRunForTarget(ctx, { runId, targetNetwork: "local_hardhat" })
            .catch((err: unknown) => {
              throw new UnavailableError("database", { cause: err });
            }),
          this.gate
            .checkRunForTarget(ctx, { runId, targetNetwork: "sepolia" })
            .catch((err: unknown) => {
              throw new UnavailableError("database", { cause: err });
            }),
        ]);

        if (!localRes.ok) return localRes;
        if (!sepoliaRes.ok) return sepoliaRes;

        const summary = summaries.get(runId);
        const runPassed = summary?.status === "finished" && summary.outcome === "passed";

        return ok({
          runId,
          approvalStatus: localRes.value.approvalStatus,
          approvalSource: localRes.value.approvalSource,
          approvedAt: localRes.value.approvedAt,
          approverUserId: localRes.value.approverUserId,
          policyDecision: localRes.value.policyDecision,
          policyVersion: localRes.value.policyVersion,
          targets: {
            local_hardhat: toTargetEligibility(localRes.value, runPassed),
            sepolia: toTargetEligibility(sepoliaRes.value, runPassed),
          },
        });
      }),
    );

    const items: RunEligibilityItem[] = [];
    for (const res of itemResults) {
      if (!res.ok) return res;
      items.push(res.value);
    }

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
      this.artifacts.listForRun(ctx, runId).catch((err: unknown) => {
        throw new UnavailableError("database", { cause: err });
      }),
      this.environments.listForProject(ctx, projectId).catch((err: unknown) => {
        throw new UnavailableError("database", { cause: err });
      }),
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
  async getConstructorInputs(
    ctx: CallContext,
    projectId: ProjectId,
    artifactId: ArtifactId,
  ): Promise<Result<ConstructorInputsResponse>> {
    await this.permissions.assertCan(ctx, "deployment.request", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
    });
    const res = await this.artifacts.get(ctx, artifactId).catch((err: unknown) => {
      throw new UnavailableError("database", { cause: err });
    });
    if (!res.ok) return res;
    const ctor = res.value.abi.find((item) => item.type === "constructor");
    return ok({
      artifactId,
      contractName: res.value.ref.contractName,
      payable: ctor?.stateMutability === "payable",
      inputs: ctor?.inputs ?? [],
    });
  }
}
