// @provider m2
// @consumers m1 (signer, key replacement)
// C-022 attempt read port for M1 (contracts.d.ts §13; ADR-017 rules 1.4, 4.7; ADR-025 rule 9.2).
import type {
  Address,
  CallContext,
  ChainId,
  DeploymentAttemptId,
  EnvironmentId,
} from "../common/index.js";

/**
 * C-022 — M2 read-only port for M1 (reverse dependency, read-only; ADR-017 rules 1.4, 4.7; ADR-025 rule 9.2).
 * @provider m2  @consumers m1 (signer, key replacement)
 * @mode sync, in-process, read-only.
 */
export interface DeploymentAttemptPort {
  /** True only if the attempt exists, belongs to the environment, and has no stored signed transaction. */
  isAwaitingSignature(ctx: CallContext, deploymentAttemptId: DeploymentAttemptId): Promise<boolean>;
  /** The nonce M2 recorded on the attempt; null if the attempt is not in this environment or has none (ADR-017 rule 3.2-9). */
  getJournaledNonce(
    ctx: CallContext,
    environmentId: EnvironmentId,
    deploymentAttemptId: DeploymentAttemptId,
  ): Promise<bigint | null>;
  /** Any attempt Pending (any stage) or Unknown for this wallet. */
  hasUnresolvedForWallet(ctx: CallContext, chainId: ChainId, address: Address): Promise<boolean>;
}
