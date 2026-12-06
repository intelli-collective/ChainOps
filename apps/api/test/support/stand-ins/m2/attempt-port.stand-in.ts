// Stand-in for M2's C-022 attempt read port (TST-10, TST-11; ADR-017 rules 1.4, 4.7).
// In memory only: tests seed awaiting-signature attempt IDs and unresolved wallets via constructor.
import type { Address, CallContext, ChainId, DeploymentAttemptId, m2 } from "@chainops/contracts";

type DeploymentAttemptPort = m2.DeploymentAttemptPort;

export interface DeploymentAttemptPortSeed {
  readonly awaitingSignatureIds?: ReadonlyArray<DeploymentAttemptId>;
  readonly unresolvedWallets?: ReadonlyArray<{
    readonly chainId: ChainId;
    readonly address: Address;
  }>;
}

// ASSUMPTION: wallet address comparison is case-insensitive; if exact checksum match is required,
// remove `.toLowerCase()`.
const walletKey = (chainId: ChainId, address: Address) => `${chainId}:${address.toLowerCase()}`;

export class DeploymentAttemptPortStandIn implements DeploymentAttemptPort {
  private readonly awaitingSignature: ReadonlySet<DeploymentAttemptId>;
  private readonly unresolvedWallets: ReadonlySet<string>;

  constructor(seed: DeploymentAttemptPortSeed = {}) {
    this.awaitingSignature = new Set(seed.awaitingSignatureIds ?? []);
    this.unresolvedWallets = new Set(
      (seed.unresolvedWallets ?? []).map((w) => walletKey(w.chainId, w.address)),
    );
  }

  isAwaitingSignature(
    _ctx: CallContext,
    deploymentAttemptId: DeploymentAttemptId,
  ): Promise<boolean> {
    return Promise.resolve(this.awaitingSignature.has(deploymentAttemptId));
  }

  hasUnresolvedForWallet(_ctx: CallContext, chainId: ChainId, address: Address): Promise<boolean> {
    return Promise.resolve(this.unresolvedWallets.has(walletKey(chainId, address)));
  }
}
