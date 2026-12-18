// @provider m2
// @consumers m5 (dashboard, release report), m3 (Add Contract: entry lookup)
// C-026 registry reads and release evidence (contracts.d.ts §13; ADR-027 rule 3.6).
import type {
  Address,
  ArtifactId,
  CallContext,
  DeploymentAttemptId,
  DeploymentFailureReason,
  DeploymentStage,
  DeploymentStatus,
  EnvironmentId,
  IsoUtcString,
  Network,
  ProjectId,
  RegistryEntryId,
  RegistryStatus,
  RegistrySyncStatus,
  Result,
  RunId,
  TxHash,
  UserId,
} from "../common/index.js";

/** Release evidence chain root (ADR-027 rule 3.6). */
export interface ReleaseEvidence {
  readonly registryEntryId: RegistryEntryId;
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly environmentId: EnvironmentId;
  readonly network: Network;
  readonly contractName: string;
  readonly txHash: TxHash;
  readonly contractAddress: Address;
  readonly deployBlockNumber: bigint;
  readonly confirmedAt: IsoUtcString;
  /** System-assigned family version v1, v2… (Gate1 OQ-26). */
  readonly version: number;
  readonly lifecycle: RegistryStatus;
  readonly requestedByUserId: UserId;
}
export interface LatestRelease {
  readonly environmentId: EnvironmentId;
  /** Newest Active entry; Superseded and Local-network-reset entries are never "latest" (ADR-027 rule 3.5). */
  readonly release: ReleaseEvidence | null;
}
export interface DeploymentSummary {
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly environmentId: EnvironmentId;
  readonly runId: RunId;
  readonly contractName: string;
  readonly status: DeploymentStatus;
  readonly stage: DeploymentStage | null;
  readonly failureReason: DeploymentFailureReason | null;
  readonly registrySyncStatus: RegistrySyncStatus | null;
  readonly requestedAt: IsoUtcString;
}

/**
 * C-026 — Registry and deployment reads.
 * @provider m2  @consumers m5 (dashboard, release report), m3 (Add Contract: entry lookup)
 * @mode sync, in-process, read-only.
 */
export interface RegistryReadService {
  getReleaseEvidence(
    ctx: CallContext,
    registryEntryId: RegistryEntryId,
  ): Promise<Result<ReleaseEvidence>>;
  listLatestReleases(ctx: CallContext, projectId: ProjectId): Promise<ReadonlyArray<LatestRelease>>;
  /** All active contract families, newest confirmed first; authorized by project.view. */
  listActiveReleases(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<ReleaseEvidence>>;
  getLatestDeployments(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<DeploymentSummary>>;
}
