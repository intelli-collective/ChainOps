// Deployment preflight and attempt creation service (T-M2-004, ADR-025 r2-6, BE-12, R11).
import { Inject, Injectable } from "@nestjs/common";
import {
  type Address,
  type ArtifactId,
  type CallContext,
  type EnvironmentId,
  type PreflightReason,
  type ProjectId,
  type Reason,
  type Result,
  type RunId,
  type UserId,
  type WalletId,
  type WeiString,
  m1,
  m2,
  m4,
  m5,
} from "@chainops/contracts";
import { encodeDeployData } from "viem";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { validateConstructorCall } from "../domain/constructor-args.js";
import { DEFAULT_GAS_CAP, withGasBuffer } from "../domain/gas-cap.js";
import { type DeploymentRow, DeploymentsRepository } from "../infra/deployments.repository.js";

export interface RequestDeploymentInput {
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly environmentId: EnvironmentId;
  readonly constructorArgs: ReadonlyArray<unknown>;
  readonly valueWei: bigint;
}

interface PreflightBundle {
  readonly preflight: m2.PreflightResult;
  readonly env: m1.EnvironmentDescriptor;
  readonly artifact: m1.DeployableArtifact;
  readonly contractName: string;
  readonly maxPriorityFeePerGasWei: bigint;
  readonly walletAddress: Address;
  readonly walletId: WalletId;
}

@Injectable()
export class RequestDeploymentService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: DeploymentsRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE)
    private readonly projectLifecycle: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m4.DEPLOYMENT_GATE) private readonly gate: m4.DeploymentGate,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m1.ENVIRONMENT_READ_SERVICE) private readonly environments: m1.EnvironmentReadService,
    @Inject(m1.RPC_CLIENT_FACTORY) private readonly rpcFactory: m1.RpcClientFactory,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
  ) {}

  async preflight(
    ctx: CallContext,
    input: RequestDeploymentInput,
  ): Promise<Result<m2.PreflightResult>> {
    const res = await this.evaluatePreflight(ctx, input);
    if (!res.ok) return res;
    return ok(res.value.preflight);
  }

  async requestDeployment(
    ctx: CallContext,
    input: RequestDeploymentInput,
  ): Promise<Result<DeploymentRow>> {
    const requestedByUserId = this.requireUserActor(ctx);
    const pre = await this.evaluatePreflight(ctx, input);
    if (!pre.ok) return pre;

    const {
      preflight,
      env,
      artifact,
      contractName,
      maxPriorityFeePerGasWei,
      walletAddress,
      walletId,
    } = pre.value;
    const normalizedWallet = walletAddress.toLowerCase() as Address;

    return this.db.withTransaction<Result<DeploymentRow>>(async (tx) => {
      const active = await this.projectLifecycle.assertProjectActiveInTx(tx, ctx, input.projectId);
      if (!active.ok) return active;

      const walletBusy = () =>
        fail("ineligible", "M2_PREFLIGHT_FAILED", "Deployment preflight failed.", [
          {
            code: "WALLET_BUSY",
            message: "Another deployment attempt is already pending or unknown for this wallet.",
          },
        ]);
      const busy = await this.repo.hasUnresolvedForWalletInTx(tx, env.chainId, normalizedWallet);
      if (busy) return walletBusy();

      const row = await this.repo.insertAttemptInTx(tx, {
        projectId: input.projectId,
        runId: input.runId,
        artifactId: input.artifactId,
        artifactSha256: artifact.sha256,
        environmentId: env.id,
        network: env.network,
        chainId: BigInt(env.chainId),
        walletId,
        walletAddress: normalizedWallet,
        walletGeneration: env.walletGeneration,
        contractName,
        constructorArgs: [...input.constructorArgs],
        valueWei: input.valueWei,
        gasLimit: preflight.gasLimit,
        maxFeePerGasWei: preflight.maxFeePerGasWei,
        maxPriorityFeePerGasWei,
        maxCostWei: preflight.maxCostWei,
        requestedByUserId,
        status: "pending",
        stage: "queued",
        correlationId: ctx.correlationId,
      });
      // Two requests passed the check at once; the unique index let only one in.
      if (!row) return walletBusy();

      await this.audit.recordInTx(tx, ctx, {
        action: "m2.deployment.requested",
        resource: { type: "deployment", id: row.id },
        organizationId: ctx.organizationId,
        projectId: input.projectId,
        details: {
          deploymentAttemptId: row.id,
          runId: input.runId,
          artifactId: input.artifactId,
          artifactSha256: artifact.sha256,
          environmentId: env.id,
          network: env.network,
          contractName,
          valueWei: input.valueWei.toString() as WeiString,
        },
        detailsSchemaVersion: 1,
      });

      await this.queue.sendInTx(
        tx,
        "m2.submit-deployment",
        {
          v: 1,
          correlationId: ctx.correlationId,
          // The worker acts as itself; the requester's permission is checked again there (ADR-020 r6.2).
          actor: {
            kind: "system",
            component: "m2.deployment-submitter",
            onBehalfOfUserId: requestedByUserId,
          },
          orgId: ctx.organizationId,
          projectId: input.projectId,
          deploymentAttemptId: row.id,
          requestedByUserId,
        },
        { singletonKey: `${env.chainId}:${normalizedWallet}` },
      );

      return ok(row);
    });
  }

  private requireUserActor(ctx: CallContext): UserId {
    if (ctx.actor.kind !== "user") {
      throw new ForbiddenError("ROLE_INSUFFICIENT");
    }
    return ctx.actor.userId;
  }

  private async evaluatePreflight(
    ctx: CallContext,
    input: RequestDeploymentInput,
  ): Promise<Result<PreflightBundle>> {
    await this.permissions.assertCan(ctx, "deployment.request", {
      type: "project",
      id: input.projectId,
      organizationId: ctx.organizationId,
    });

    const envRes = await this.environments.getDescriptor(ctx, input.environmentId);
    if (!envRes.ok) return envRes;
    const env = envRes.value;
    if (env.projectId !== input.projectId) {
      return fail("ineligible", "M2_PREFLIGHT_FAILED", "Deployment preflight failed.", [
        { code: "ENVIRONMENT_NOT_IN_PROJECT", message: "Environment does not belong to project." },
      ]);
    }

    const summaries = await this.runs.getRunSummaries(ctx, [input.runId]);
    const runSummary = summaries.get(input.runId);
    if (!runSummary || runSummary.projectId !== input.projectId) {
      return fail("notFound", "PLATFORM_NOT_FOUND", "Run not found.");
    }

    const reasons: Array<Reason<PreflightReason>> = [];

    const gateRes = await this.gate.checkRunForTarget(ctx, {
      runId: input.runId,
      targetNetwork: env.network,
    });
    if (!gateRes.ok) return gateRes;
    if (!gateRes.value.allowed) {
      reasons.push(...gateRes.value.denialReasons);
    }

    if (runSummary.outcome !== "passed") {
      reasons.push({ code: "RUN_NOT_PASSED", message: "Pipeline run has not passed." });
    }

    const [artRes, detailRes] = await Promise.all([
      this.artifacts.getDeployableArtifact(ctx, input.artifactId),
      this.artifacts.get(ctx, input.artifactId),
    ]);
    let artifact: m1.DeployableArtifact | null = null;
    const contractName = detailRes.ok ? detailRes.value.ref.contractName : "";
    if (!artRes.ok) {
      if (artRes.error.code === "M1_ARTIFACT_NOT_DEPLOYABLE") {
        reasons.push({ code: "ARTIFACT_NOT_DEPLOYABLE", message: artRes.error.message });
      } else if (artRes.error.code === "M1_ARTIFACT_INTEGRITY_FAILED") {
        reasons.push({ code: "ARTIFACT_INTEGRITY_FAILED", message: artRes.error.message });
      } else {
        return artRes;
      }
    } else if (artRes.value.runId !== input.runId) {
      reasons.push({
        code: "ARTIFACT_NOT_IN_RUN",
        message: "Artifact does not belong to this run.",
      });
    } else {
      artifact = artRes.value;
      const ctor = validateConstructorCall(artifact.abi, input.constructorArgs, input.valueWei);
      if (!ctor.ok && ctor.reason) {
        reasons.push({
          code: ctor.reason,
          message: ctor.message ?? "Invalid constructor arguments.",
        });
      }
    }

    const walletAddress = env.walletAddress;
    const walletId = env.walletId;
    if (!walletAddress || !walletId || env.walletGeneration <= 0) {
      reasons.push({ code: "WALLET_NOT_READY", message: "Deployer wallet is not ready." });
    }
    if (env.connectionStatus !== "reachable") {
      reasons.push({ code: "RPC_UNAVAILABLE", message: "Environment is not reachable." });
    }

    if (walletAddress) {
      const busy = await this.db.withTransaction((tx) =>
        this.repo.hasUnresolvedForWalletInTx(tx, env.chainId, walletAddress),
      );
      if (busy) {
        reasons.push({
          code: "WALLET_BUSY",
          message: "Another deployment attempt is already pending or unknown for this wallet.",
        });
      }
    }

    const hasCtorError = reasons.some(
      (r) => r.code === "CONSTRUCTOR_ARGS_INVALID" || r.code === "VALUE_NOT_ALLOWED",
    );

    if (
      !artifact ||
      !walletAddress ||
      !walletId ||
      env.connectionStatus !== "reachable" ||
      hasCtorError
    ) {
      return fail("ineligible", "M2_PREFLIGHT_FAILED", "Deployment preflight failed.", reasons);
    }

    // RPC calls run strictly outside any DB transaction (BE-12).
    const rpcRes = await this.rpcFactory.clientFor(ctx, env.id, "deploy");
    if (!rpcRes.ok) {
      if (reasons.length > 0) {
        return fail("ineligible", "M2_PREFLIGHT_FAILED", "Deployment preflight failed.", reasons);
      }
      return rpcRes;
    }

    const rpc = rpcRes.value;
    const data = encodeDeployData({
      abi: artifact.abi,
      bytecode: artifact.creationBytecode,
      args: input.constructorArgs,
    });

    // The four reads run together, but each outcome is kept apart so that only a node error on
    // the estimate itself is reported as ESTIMATE_FAILED (review R212-02).
    const [chainRead, estimateRead, feeRead, balanceRead] = await Promise.allSettled([
      rpc.getChainId(),
      rpc.estimateGas({ from: walletAddress, data, valueWei: input.valueWei }),
      rpc.getFeeData(),
      rpc.getBalance(walletAddress),
    ]);
    if (
      chainRead.status === "rejected" ||
      feeRead.status === "rejected" ||
      balanceRead.status === "rejected" ||
      estimateRead.status === "rejected"
    ) {
      const othersFailed =
        chainRead.status === "rejected" ||
        feeRead.status === "rejected" ||
        balanceRead.status === "rejected";
      // ASSUMPTION: M1_RPC_ERROR is what the RPC client returns when the node answers with an
      // error (for example a revert during estimation); timeouts and unreachable nodes use other
      // codes. If M1 later splits revert from other node errors, only this check changes.
      const estimateError: unknown =
        estimateRead.status === "rejected" ? estimateRead.reason : null;
      const nodeAnswered =
        (estimateError as { code?: unknown } | null)?.code === "M1_RPC_ERROR" && !othersFailed;
      reasons.push(
        nodeAnswered
          ? {
              code: "ESTIMATE_FAILED",
              message: "The deployment would fail (gas estimation failed).",
            }
          : { code: "RPC_UNAVAILABLE", message: "RPC endpoint is unavailable." },
      );
      return fail("ineligible", "M2_PREFLIGHT_FAILED", "Deployment preflight failed.", reasons);
    }
    const chainId = chainRead.value;
    const estimate = estimateRead.value;
    const feeData = feeRead.value;
    const balanceWei = balanceRead.value;
    // ADR-025 rule 8.2: gasLimit = estimate x 1.2.
    const gasLimit = withGasBuffer(estimate);
    if (gasLimit > DEFAULT_GAS_CAP) {
      reasons.push({
        code: "GAS_LIMIT_EXCEEDED",
        message: "The deployment needs more gas than the network allows.",
      });
    }

    if (BigInt(chainId) !== BigInt(env.chainId)) {
      reasons.push({
        code: "WRONG_CHAIN",
        message: "Environment RPC chain ID does not match configuration.",
      });
    }

    const maxFeePerGasWei = feeData.baseFeeWei * 2n + feeData.maxPriorityFeePerGasWei;
    const maxCostWei = gasLimit * maxFeePerGasWei + input.valueWei;
    const balanceAfterWei = balanceWei - maxCostWei;

    if (balanceWei < maxCostWei) {
      reasons.push({
        code: "INSUFFICIENT_BALANCE",
        message: "Deployer wallet balance is below the estimated max cost.",
      });
    }

    if (reasons.length > 0) {
      return fail("ineligible", "M2_PREFLIGHT_FAILED", "Deployment preflight failed.", reasons);
    }

    return ok({
      preflight: {
        gasLimit,
        maxFeePerGasWei,
        maxCostWei,
        balanceWei,
        balanceAfterWei,
      },
      env,
      artifact,
      contractName,
      maxPriorityFeePerGasWei: feeData.maxPriorityFeePerGasWei,
      walletAddress,
      walletId,
    });
  }
}
