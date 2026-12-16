// @provider m1
// @consumers m2 (deployment-submit job only)
// C-020 signer (contracts.d.ts §10; ADR-017). Types only; the signer itself stays worker-only in M1 (R8).
import type {
  Address,
  ArtifactId,
  ChainId,
  CorrelationId,
  DeploymentAttemptId,
  EnvironmentId,
  Hex,
  OrganizationId,
  ProjectId,
  RunId,
  TxHash,
  UserId,
} from "../common/index.js";

/** Contract-creation transaction to sign (ADR-017 rule 2). No `to` field exists. */
export interface UnsignedCreationTx {
  readonly chainId: ChainId;
  readonly nonce: bigint;
  readonly data: Hex;
  readonly valueWei: bigint;
  readonly gasLimit: bigint;
  readonly maxFeePerGasWei: bigint;
  readonly maxPriorityFeePerGasWei: bigint;
}
/** Trusted internal context (P-CMD-005) the signer uses for its own re-checks (ADR-017 rule 2). */
export interface SignerCallContext {
  readonly deploymentAttemptId: DeploymentAttemptId;
  /** Scope the signer re-reads persisted state in (ADR-020 rule 7). */
  readonly organizationId: OrganizationId;
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly expectedWalletAddress: Address;
  readonly walletGeneration: number;
  readonly actorUserId: UserId;
  readonly correlationId: CorrelationId;
}
/** Never key material. */
export interface SignedTx {
  readonly rawTransaction: Hex;
  readonly txHash: TxHash;
  readonly from: Address;
}

/**
 * C-020 — Signer. Registered only in the worker; imported only from `@chainops/m1/signer-internal`
 * by M2's deployment-submit handler (ADR-017 rule 1). Re-reads persisted state; refuses with SignerError.
 * Writes `m1.signer.transaction_signed` / `m1.signer.signing_refused` standalone (ADR-028 rule 3).
 * @provider m1  @consumers m2 (submit job only)
 * @mode sync, in-process, worker only. DI token: SIGNER (not exported from M1's public index).
 */
export interface Signer {
  signTransaction(
    environmentId: EnvironmentId,
    tx: UnsignedCreationTx,
    ctx: SignerCallContext,
  ): Promise<SignedTx>;
}
