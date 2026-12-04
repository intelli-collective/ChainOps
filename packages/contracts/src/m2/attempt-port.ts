// @provider m2
// @consumers m1 (signer, key replacement)
// C-022 attempt read port for M1 (contracts.d.ts §13; ADR-017 rules 1.4, 4.7; ADR-025 rule 9.2).
import type { Address, CallContext, ChainId, DeploymentAttemptId } from "../common/index.js";

/**
 * C-022 — M2 read-only port for M1 (reverse dependency, read-only; ADR-017 rules 1.4, 4.7; ADR-025 rule 9.2).
 * @provider m2  @consumers m1 (signer, key replacement)
 * @mode sync, in-process, read-only.
 */
export interface DeploymentAttemptPort {
  /** True only if the attempt exists, belongs to the environment, and has no stored signed transaction. */
  isAwaitingSignature(ctx: CallContext, deploymentAttemptId: DeploymentAttemptId): Promise<boolean>;
  /** Any attempt Pending (any stage) or Unknown for this wallet. */
  hasUnresolvedForWallet(ctx: CallContext, chainId: ChainId, address: Address): Promise<boolean>;
}
