// C-022 contract suite: attempt read port for M1 (ADR-017 rules 1.4, 4.7; TST-11).
// Runs against the stand-in now; the real facade ticket adds the real side.
import type {
  Address,
  CallContext,
  ChainId,
  CorrelationId,
  DeploymentAttemptId,
  m2,
} from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { DeploymentAttemptPortStandIn } from "../../../../test/support/stand-ins/m2/index.js";

type DeploymentAttemptPort = m2.DeploymentAttemptPort;

// ASSUMPTION: attempt IDs and wallet addresses are local to this suite until M1/M2 add them to
// shared fixtures (fixtures/index.ts). Same UUIDv7 layout.
const attempt = {
  awaiting: "019ae000-0000-7000-8000-000000000e01" as DeploymentAttemptId,
  alreadySigned: "019ae000-0000-7000-8000-000000000e02" as DeploymentAttemptId,
  unknown: "019ae000-0000-7000-8000-000000000e03" as DeploymentAttemptId,
};

const chainLocal = 31337 as ChainId;
const chainSepolia = 11155111 as ChainId;
const busyWallet = "0x1111111111111111111111111111111111111111" as Address;
const idleWallet = "0x2222222222222222222222222222222222222222" as Address;

const ctx: CallContext = {
  actor: { kind: "system", component: "m2.deployment-submitter" },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: "019ae000-0000-7000-8000-000000000c11" as CorrelationId,
};

const attemptPortContract = defineContractSuite<DeploymentAttemptPort>(
  "DeploymentAttemptPort",
  (port) => {
    it("[AC-T-M2-001] returns true when attempt is awaiting signature", async () => {
      expect(await port().isAwaitingSignature(ctx, attempt.awaiting)).toBe(true);
    });

    it("[AC-T-M2-001] returns false for signed or unknown attempts", async () => {
      expect(await port().isAwaitingSignature(ctx, attempt.alreadySigned)).toBe(false);
      expect(await port().isAwaitingSignature(ctx, attempt.unknown)).toBe(false);
    });

    it("[AC-T-M2-001] reports unresolved pending/unknown attempts per chain and wallet", async () => {
      expect(await port().hasUnresolvedForWallet(ctx, chainLocal, busyWallet)).toBe(true);
      expect(await port().hasUnresolvedForWallet(ctx, chainSepolia, busyWallet)).toBe(false);
      expect(await port().hasUnresolvedForWallet(ctx, chainLocal, idleWallet)).toBe(false);
    });
  },
);

attemptPortContract(
  "stand-in",
  () =>
    new DeploymentAttemptPortStandIn({
      awaitingSignatureIds: [attempt.awaiting],
      unresolvedWallets: [{ chainId: chainLocal, address: busyWallet }],
    }),
);
