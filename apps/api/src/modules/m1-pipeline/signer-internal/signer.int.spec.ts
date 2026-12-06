// C-020 contract suite: signer (ADR-017, TST-11). Kept next to the restricted signer entry point.
// Runs against the stand-in now; the real signer is added by the M1 signer ticket.
// Acceptance (#109): the stand-in returns a deterministic signed tx for Hardhat account #0.
import type { Address, CorrelationId, DeploymentAttemptId, m1 } from "@chainops/contracts";
import { parseTransaction, recoverTransactionAddress } from "viem";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  hardhatAccount0Address,
  m1Ids,
  SignerStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";

type Signer = m1.Signer;

const tx: m1.UnsignedCreationTx = {
  chainId: 31337,
  nonce: 0n,
  data: "0x6080604052348015600f57600080fd5b50",
  valueWei: 0n,
  gasLimit: 500_000n,
  maxFeePerGasWei: 2_000_000_000n,
  maxPriorityFeePerGasWei: 1_000_000_000n,
};

const ctx: m1.SignerCallContext = {
  deploymentAttemptId: "019ae000-0000-7000-8000-000000510001" as DeploymentAttemptId,
  runId: m1Ids.run128,
  artifactId: m1Ids.escrowArtifact,
  expectedWalletAddress: hardhatAccount0Address,
  walletGeneration: 1,
  actorUserId: fx.user.approverDeveloper.id,
  correlationId: "019ae000-0000-7000-8000-000000000c20" as CorrelationId,
};

const signerContract = defineContractSuite<Signer>("Signer", (signer) => {
  it("[C-020] signs a contract creation from the environment's wallet", async () => {
    const signed = await signer().signTransaction(m1Ids.localEnvironment, tx, ctx);
    const recovered = await recoverTransactionAddress({
      serializedTransaction: signed.rawTransaction as `0x02${string}`,
    });
    expect(recovered.toLowerCase()).toBe(signed.from.toLowerCase());
    const parsed = parseTransaction(signed.rawTransaction);
    expect(parsed).toMatchObject({ chainId: 31337, nonce: 0, gas: 500_000n });
    expect(parsed.to ?? null).toBeNull();
  });

  it("[C-020] refuses a chain mismatch with M1_SIGNING_REFUSED", async () => {
    await expect(
      signer().signTransaction(m1Ids.localEnvironment, { ...tx, chainId: 11155111 }, ctx),
    ).rejects.toMatchObject({ code: "M1_SIGNING_REFUSED", reason: "CHAIN_MISMATCH" });
  });

  it("[C-020] refuses a wallet that is not the environment's", async () => {
    const other = {
      ...ctx,
      expectedWalletAddress: "0x000000000000000000000000000000000000dead" as Address,
    };
    await expect(signer().signTransaction(m1Ids.localEnvironment, tx, other)).rejects.toMatchObject(
      { reason: "WALLET_MISMATCH" },
    );
  });

  it("[C-020] refuses an unknown environment", async () => {
    await expect(signer().signTransaction(m1Ids.unknownEnvironment, tx, ctx)).rejects.toMatchObject(
      { code: "M1_SIGNING_REFUSED", reason: "ENVIRONMENT_NOT_FOUND" },
    );
  });
});

signerContract("stand-in", () => new SignerStandIn());

it("[#109] stand-in signs deterministically with Hardhat account #0", async () => {
  const first = await new SignerStandIn().signTransaction(m1Ids.localEnvironment, tx, ctx);
  const second = await new SignerStandIn().signTransaction(m1Ids.localEnvironment, tx, ctx);
  expect(second).toEqual(first);
  expect(first.from).toBe("0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266");
  expect(first.txHash).toMatch(/^0x[0-9a-f]{64}$/);
});

it("[C-020] stand-in has no Sepolia key and reports SIGNER_UNAVAILABLE", async () => {
  await expect(
    new SignerStandIn().signTransaction(
      m1Ids.sepoliaEnvironment,
      { ...tx, chainId: 11155111 },
      ctx,
    ),
  ).rejects.toMatchObject({ code: "M1_SIGNER_UNAVAILABLE", reason: "SIGNER_UNAVAILABLE" });
});

it("[C-020] stand-in refuses with a configured reason (Blocked before signing)", async () => {
  const signer = new SignerStandIn({ refuseWith: "PROJECT_ARCHIVED" });
  await expect(signer.signTransaction(m1Ids.localEnvironment, tx, ctx)).rejects.toMatchObject({
    code: "M1_SIGNING_REFUSED",
    reason: "PROJECT_ARCHIVED",
  });
  expect(signer.calls).toHaveLength(1);
});
