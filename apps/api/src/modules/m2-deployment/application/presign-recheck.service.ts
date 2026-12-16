// The preflight checks of ADR-025 rule 2.1 again, right before signing (rule 2.5, ADR-020 rule 6.2).
// There is no wallet-busy check: the attempt being sent is itself the unresolved attempt on its
// wallet. Constructor arguments and the gas estimate are not repeated: both are frozen on the
// attempt, and the signer checks the value and the gas cap.
import { Inject, Injectable } from "@nestjs/common";
import { type BlockedBeforeSigningDetail, type CallContext, m1, m4, m5 } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import type { DeploymentRow } from "../infra/deployments.repository.js";

export type RecheckResult =
  | {
      readonly ok: true;
      readonly artifact: m1.DeployableArtifact;
      readonly rpc: m1.DeployRpcClient;
      readonly nonce: bigint;
    }
  | { readonly ok: false; readonly code: BlockedBeforeSigningDetail };

const refused = (code: BlockedBeforeSigningDetail): RecheckResult => ({ ok: false, code });

@Injectable()
export class PresignRecheckService {
  constructor(
    private readonly db: DatabaseService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE)
    private readonly lifecycle: m5.ProjectLifecycleService,
    @Inject(m4.DEPLOYMENT_GATE) private readonly gate: m4.DeploymentGate,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m1.ENVIRONMENT_READ_SERVICE) private readonly environments: m1.EnvironmentReadService,
    @Inject(m1.RPC_CLIENT_FACTORY) private readonly rpcFactory: m1.RpcClientFactory,
  ) {}

  /** `requester` is a context for the user who pressed "Deploy now". */
  async check(requester: CallContext, row: DeploymentRow): Promise<RecheckResult> {
    const decision = await this.permissions.can(requester, "deployment.request", {
      type: "project",
      id: row.projectId,
      organizationId: requester.organizationId,
      projectId: row.projectId,
    });
    if (!decision.allowed) {
      return refused(
        decision.reason === "PROJECT_ARCHIVED" ? "PROJECT_ARCHIVED" : "PERMISSION_REVOKED",
      );
    }
    const active = await this.db.withTransaction((tx) =>
      this.lifecycle.assertProjectActiveInTx(tx, requester, row.projectId),
    );
    if (!active.ok) return refused("PROJECT_ARCHIVED");

    const env = await this.environments.getDescriptor(requester, row.environmentId);
    if (!env.ok || env.value.projectId !== row.projectId) {
      return refused("ENVIRONMENT_NOT_IN_PROJECT");
    }
    const { walletId, walletAddress, walletGeneration, network, chainId } = env.value;
    if (
      walletId !== row.walletId ||
      walletAddress?.toLowerCase() !== row.walletAddress ||
      walletGeneration !== row.walletGeneration
    ) {
      return refused("WALLET_NOT_READY");
    }

    const run = (await this.runs.getRunSummaries(requester, [row.runId])).get(row.runId);
    if (!run || run.projectId !== row.projectId || run.outcome !== "passed") {
      return refused("RUN_NOT_PASSED");
    }

    const artifact = await this.artifacts.getDeployableArtifact(requester, row.artifactId);
    if (!artifact.ok) {
      return refused(
        artifact.error.code === "M1_ARTIFACT_INTEGRITY_FAILED"
          ? "ARTIFACT_INTEGRITY_FAILED"
          : "ARTIFACT_NOT_DEPLOYABLE",
      );
    }
    if (artifact.value.runId !== row.runId) return refused("ARTIFACT_NOT_IN_RUN");
    if (artifact.value.sha256 !== row.artifactSha256) return refused("ARTIFACT_INTEGRITY_FAILED");

    const gate = await this.gate.checkRunForTarget(requester, {
      runId: row.runId,
      targetNetwork: network,
    });
    if (!gate.ok) return refused("NO_APPROVAL_ENTRY");
    if (!gate.value.allowed) {
      return refused(gate.value.denialReasons[0]?.code ?? "NO_APPROVAL_ENTRY");
    }

    // RPC calls run strictly outside any DB transaction (BE-12).
    try {
      const rpc = await this.rpcFactory.clientFor(requester, row.environmentId, "deploy");
      if (!rpc.ok) return refused("RPC_UNAVAILABLE");
      const [rpcChainId, balanceWei, nonce] = await Promise.all([
        rpc.value.getChainId(),
        rpc.value.getBalance(row.walletAddress),
        rpc.value.getPendingTransactionCount(row.walletAddress),
      ]);
      if (BigInt(rpcChainId) !== BigInt(chainId) || BigInt(chainId) !== row.chainId) {
        return refused("WRONG_CHAIN");
      }
      // The fee caps were frozen on the attempt (ADR-025 rule 2.3).
      if (balanceWei < row.maxCostWei) return refused("INSUFFICIENT_BALANCE");
      return { ok: true, artifact: artifact.value, rpc: rpc.value, nonce };
    } catch {
      return refused("RPC_UNAVAILABLE");
    }
  }
}
