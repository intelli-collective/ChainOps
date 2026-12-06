// Stand-in for M1's C-020 signer (TST-10, TST-11; ADR-017). For M2's submit-job tests only.
// Signs with Hardhat's well-known public test account #0 (ADR-010 rule 11, TST-07): the key below is
// printed by every `hardhat node` and holds no real funds. It never appears in fixtures.
// The same input always gives the same signed bytes (deterministic ECDSA, RFC 6979).
// ASSUMPTION: the stand-in has no Sepolia key, so signing for any other environment refuses with
// SIGNER_UNAVAILABLE. Tests that need another refusal set `refuseWith`.
import type {
  Address,
  ChainId,
  EnvironmentId,
  GateDenialReason,
  m1,
  SignerRefusalCode,
  TxHash,
} from "@chainops/contracts";
import { keccak256 } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { SignerError } from "../../../../src/platform/errors/platform.error.js";
import { hardhatAccount0Address } from "./environment-read.stand-in.js";
import { m1Ids } from "./ids.js";

type Signer = m1.Signer;
type SignedTx = m1.SignedTx;
type SignerCallContext = m1.SignerCallContext;
type UnsignedCreationTx = m1.UnsignedCreationTx;

/** Hardhat account #0 private key: public test value (TST-07), never a real wallet. */
const HARDHAT_ACCOUNT_0_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

export interface SignerStandInOptions {
  /** Environments the stand-in can sign for; default Local Hardhat (31337). */
  readonly environments?: ReadonlyMap<EnvironmentId, { readonly chainId: ChainId }>;
  /** Refuse every call with this reason (M2 "Blocked before signing" tests). */
  readonly refuseWith?: SignerRefusalCode;
  readonly gateDenialReasons?: ReadonlyArray<GateDenialReason>;
}

export class SignerStandIn implements Signer {
  private readonly account = privateKeyToAccount(HARDHAT_ACCOUNT_0_KEY);
  private readonly environments: ReadonlyMap<EnvironmentId, { readonly chainId: ChainId }>;
  /** Every call, without key material. */
  readonly calls: Array<{
    environmentId: EnvironmentId;
    tx: UnsignedCreationTx;
    ctx: SignerCallContext;
  }> = [];

  constructor(private readonly options: SignerStandInOptions = {}) {
    this.environments =
      options.environments ?? new Map([[m1Ids.localEnvironment, { chainId: 31337 }]]);
  }

  /** The signing address: Hardhat account #0. */
  get address(): Address {
    return hardhatAccount0Address;
  }

  async signTransaction(
    environmentId: EnvironmentId,
    tx: UnsignedCreationTx,
    ctx: SignerCallContext,
  ): Promise<SignedTx> {
    this.calls.push({ environmentId, tx, ctx });
    if (this.options.refuseWith) {
      throw new SignerError(this.options.refuseWith, this.options.gateDenialReasons);
    }
    const environment = this.environments.get(environmentId);
    if (!environment) {
      throw new SignerError(
        environmentId === m1Ids.sepoliaEnvironment ? "SIGNER_UNAVAILABLE" : "ENVIRONMENT_NOT_FOUND",
      );
    }
    if (tx.chainId !== environment.chainId) throw new SignerError("CHAIN_MISMATCH");
    if (ctx.expectedWalletAddress.toLowerCase() !== this.address) {
      throw new SignerError("WALLET_MISMATCH");
    }
    // Contract creation only: the type has no `to`, and none is passed here (ADR-017 rule 2).
    const rawTransaction = await this.account.signTransaction({
      type: "eip1559",
      chainId: tx.chainId,
      nonce: Number(tx.nonce),
      data: tx.data,
      value: tx.valueWei,
      gas: tx.gasLimit,
      maxFeePerGas: tx.maxFeePerGasWei,
      maxPriorityFeePerGas: tx.maxPriorityFeePerGasWei,
    });
    return { rawTransaction, txHash: keccak256(rawTransaction) as TxHash, from: this.address };
  }
}
