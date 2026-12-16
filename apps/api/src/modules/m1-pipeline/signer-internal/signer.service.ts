// C-020 signer (ADR-017). Worker only. It re-reads persisted state and refuses unless every check
// of rule 3.2 passes; it never trusts M2's preflight. Key material is never returned or logged.
import { Inject, Injectable } from "@nestjs/common";
import {
  type Address,
  type CallContext,
  type EnvironmentId,
  type GateDenialReason,
  type Hex,
  m1,
  m2,
  m4,
  m5,
  type SignerRefusalCode,
  type TxHash,
  type Uint64String,
} from "@chainops/contracts";
import { bytesToHex, keccak256 } from "viem";
import { mnemonicToAccount, privateKeyToAccount } from "viem/accounts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { SignerError } from "../../../platform/errors/platform.error.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";
import { WalletKeyEncryptionService } from "../infra/wallet-key-encryption.service.js";

/** ASSUMPTION: a fixed cap until DEC-M2-007 is decided; the same value as M2's preflight. */
const GAS_LIMIT_CAP = 30_000_000n;
const CHAIN_IDS = { local_hardhat: 31337, sepolia: 11155111 } as const;
// Hardhat's published development mnemonic. Account #0 is public on every `hardhat node` and holds
// no real funds (ADR-016 rule 1.4); Local deployments are not a security boundary (ADR-017).
const HARDHAT_MNEMONIC = "test test test test test test test test test test test junk";

type Wallet = NonNullable<
  Awaited<ReturnType<EnvironmentsRepository["findWithActiveWalletInTx"]>>
>["wallet"];

function gateRefusal(reasons: ReadonlyArray<GateDenialReason>): SignerRefusalCode {
  if (reasons.includes("NOT_RELEASE_BRANCH")) return "RUN_NOT_MAIN";
  if (reasons.includes("AUTO_APPROVAL_LOCAL_ONLY")) return "APPROVAL_SOURCE_NOT_ALLOWED";
  return "APPROVAL_NOT_VALID";
}

@Injectable()
export class SignerService implements m1.Signer {
  constructor(
    private readonly db: DatabaseService,
    private readonly environments: EnvironmentsRepository,
    private readonly encryption: WalletKeyEncryptionService,
    @Inject(m1.ARTIFACT_READ_SERVICE) private readonly artifacts: m1.ArtifactReadService,
    @Inject(m2.DEPLOYMENT_ATTEMPT_PORT) private readonly attempts: m2.DeploymentAttemptPort,
    @Inject(m4.DEPLOYMENT_GATE) private readonly gate: m4.DeploymentGate,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE)
    private readonly lifecycle: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
  ) {}

  async signTransaction(
    environmentId: EnvironmentId,
    tx: m1.UnsignedCreationTx,
    signer: m1.SignerCallContext,
  ): Promise<m1.SignedTx> {
    const ctx: CallContext = {
      actor: { kind: "user", userId: signer.actorUserId },
      organizationId: signer.organizationId,
      projectId: signer.projectId,
      correlationId: signer.correlationId,
    };
    try {
      const wallet = await this.check(ctx, environmentId, tx, signer);
      const signed = await this.sign(wallet, tx);
      await this.audit.recordStandalone(ctx, {
        action: "m1.signer.transaction_signed",
        resource: { type: "deployment", id: signer.deploymentAttemptId },
        organizationId: ctx.organizationId,
        projectId: signer.projectId,
        details: {
          deploymentAttemptId: signer.deploymentAttemptId,
          environmentId,
          chainId: tx.chainId,
          txHash: signed.txHash,
          from: signed.from,
          nonce: tx.nonce.toString() as Uint64String,
        },
        detailsSchemaVersion: 1,
      });
      return signed;
    } catch (error) {
      if (!(error instanceof SignerError)) throw error;
      await this.audit.recordStandalone(ctx, {
        action: "m1.signer.signing_refused",
        resource: { type: "deployment", id: signer.deploymentAttemptId },
        organizationId: ctx.organizationId,
        projectId: signer.projectId,
        details: {
          deploymentAttemptId: signer.deploymentAttemptId,
          environmentId,
          reason: error.reason,
          gateDenialReasons: error.gateDenialReasons ?? [],
        },
        detailsSchemaVersion: 1,
      });
      throw error;
    }
  }

  /** ADR-017 rule 3.2. Returns the wallet to sign with. */
  private async check(
    ctx: CallContext,
    environmentId: EnvironmentId,
    tx: m1.UnsignedCreationTx,
    signer: m1.SignerCallContext,
  ): Promise<NonNullable<Wallet>> {
    const record = await this.db.withTransaction((dbTx) =>
      this.environments.findWithActiveWalletInTx(dbTx, environmentId),
    );
    if (!record || record.env.projectId !== signer.projectId) {
      throw new SignerError("ENVIRONMENT_NOT_FOUND");
    }
    const { env, wallet } = record;

    const active = await this.db.withTransaction((dbTx) =>
      this.lifecycle.assertProjectActiveInTx(dbTx, ctx, signer.projectId),
    );
    if (!active.ok) {
      // A deleted project, or one of another organization, is not an archived one.
      throw new SignerError(
        active.error.code === "M5_PROJECT_ARCHIVED" ? "PROJECT_ARCHIVED" : "ENVIRONMENT_NOT_FOUND",
      );
    }

    if (!(await this.attempts.isAwaitingSignature(ctx, signer.deploymentAttemptId))) {
      throw new SignerError("ATTEMPT_NOT_AWAITING_SIGNATURE");
    }
    const nonce = await this.attempts.getJournaledNonce(
      ctx,
      environmentId,
      signer.deploymentAttemptId,
    );
    if (nonce === null) throw new SignerError("ATTEMPT_NOT_AWAITING_SIGNATURE");

    const gate = await this.gate.checkRunForTarget(ctx, {
      runId: signer.runId,
      targetNetwork: env.network,
    });
    if (!gate.ok) throw new SignerError("APPROVAL_NOT_VALID");
    if (!gate.value.allowed) {
      const reasons = gate.value.denialReasons.map((reason) => reason.code);
      throw new SignerError(gateRefusal(reasons), reasons);
    }

    if (CHAIN_IDS[env.network] !== Number(env.chainId)) {
      throw new SignerError("NETWORK_NOT_ALLOWED");
    }
    if (BigInt(tx.chainId) !== BigInt(env.chainId)) throw new SignerError("CHAIN_MISMATCH");
    if ("to" in tx) throw new SignerError("NOT_CONTRACT_CREATION");

    const artifact = await this.artifacts.getDeployableArtifact(ctx, signer.artifactId);
    if (
      !artifact.ok ||
      artifact.value.runId !== signer.runId ||
      artifact.value.projectId !== signer.projectId ||
      !tx.data.toLowerCase().startsWith(artifact.value.creationBytecode.toLowerCase())
    ) {
      throw new SignerError("ARTIFACT_MISMATCH");
    }

    const payable = artifact.value.abi.some(
      (item) => item.type === "constructor" && item.stateMutability === "payable",
    );
    if (tx.valueWei !== 0n && !payable) throw new SignerError("VALUE_NOT_ALLOWED");
    if (tx.gasLimit > GAS_LIMIT_CAP) throw new SignerError("GAS_LIMIT_EXCEEDED");
    if (tx.nonce !== nonce) throw new SignerError("NONCE_MISMATCH");

    if (
      !wallet ||
      wallet.generation !== signer.walletGeneration ||
      wallet.address.toLowerCase() !== signer.expectedWalletAddress.toLowerCase()
    ) {
      throw new SignerError("WALLET_MISMATCH");
    }
    return wallet;
  }

  private async sign(wallet: NonNullable<Wallet>, tx: m1.UnsignedCreationTx): Promise<m1.SignedTx> {
    const account = this.accountFor(wallet, tx);
    if (account.address.toLowerCase() !== wallet.address.toLowerCase()) {
      throw new SignerError("WALLET_MISMATCH");
    }
    const rawTransaction: Hex = await account.signTransaction({
      type: "eip1559",
      chainId: tx.chainId,
      nonce: Number(tx.nonce),
      data: tx.data,
      value: tx.valueWei,
      gas: tx.gasLimit,
      maxFeePerGas: tx.maxFeePerGasWei,
      maxPriorityFeePerGas: tx.maxPriorityFeePerGasWei,
    });
    return {
      rawTransaction,
      txHash: keccak256(rawTransaction) as TxHash,
      from: account.address.toLowerCase() as Address,
    };
  }

  private accountFor(wallet: NonNullable<Wallet>, tx: m1.UnsignedCreationTx) {
    if (wallet.keySource === "builtin") {
      // The public test key signs for Local Hardhat only, whatever the row says.
      if (tx.chainId !== CHAIN_IDS.local_hardhat) throw new SignerError("SIGNER_UNAVAILABLE");
      const key = mnemonicToAccount(HARDHAT_MNEMONIC).getHdKey().privateKey;
      if (!key) throw new SignerError("SIGNER_UNAVAILABLE");
      return privateKeyToAccount(bytesToHex(key));
    }
    if (!wallet.privateKeyCiphertext) throw new SignerError("SIGNER_UNAVAILABLE");
    let plaintext: Buffer | undefined;
    try {
      plaintext = this.encryption.decrypt(
        { table: "pipeline.deployer_wallets", column: "private_key_ciphertext", rowId: wallet.id },
        wallet.privateKeyCiphertext,
      );
      // ASSUMPTION: viem takes the key as a string, which cannot be zeroed; only the buffer is.
      // It stays in memory until garbage collection (ADR-017 security notes: worker compromise).
      return privateKeyToAccount(plaintext.toString("utf8") as Hex);
    } catch {
      // No cause: the underlying error could quote key material.
      throw new SignerError("DECRYPTION_FAILED");
    } finally {
      plaintext?.fill(0);
    }
  }
}
