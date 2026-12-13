// Demo deployments, one for each status the list and detail screens show (#203). The rows are
// history only: no job is queued, nothing is signed and nothing is sent to a network.
import type { Address, BlockHash, DeploymentAttemptId, TxHash } from "@chainops/contracts";
import { inArray } from "drizzle-orm";
import type { DemoSeedStep } from "../../../scripts/demo-seed/provision.js";
import { deployments } from "../../../src/modules/m2-deployment/infra/tables/deployments.table.js";
import { registryEntries } from "../../../src/modules/m2-deployment/infra/tables/registry-entries.table.js";
import { transactions } from "../../../src/modules/m2-deployment/infra/tables/transactions.table.js";
import { fx } from "../fixtures/index.js";
import { run128Sha256 } from "../m1/artifacts.js";
import { demoEnvironments } from "../m1/demo-release.js";
import { m1Ids } from "../stand-ins/m1/ids.js";

const projectId = fx.project.chainVault.id;

const id = (counter: number) =>
  `019ae000-0000-7000-8000-00000020${String(counter).padStart(4, "0")}` as DeploymentAttemptId;

export const demoDeploymentIds = {
  confirmed: id(1),
  reverted: id(2),
  blocked: id(3),
  pending: id(4),
  unknown: id(5),
} as const;

const txHash = (byte: string) => `0x${byte.repeat(32)}` as TxHash;
const blockHash = `0x${"bb".repeat(32)}` as BlockHash;
const contractAddress = `0x${"c0".repeat(20)}` as Address;
const at = (day: number, seconds = 0) => new Date(Date.UTC(2026, 11, day, 10, 0, seconds));

type Attempt = Pick<
  typeof deployments.$inferInsert,
  "id" | "status" | "stage" | "failureReason" | "errorMessage" | "txHash" | "nonce"
> &
  Partial<typeof deployments.$inferInsert> & {
    readonly environment: keyof typeof demoEnvironments;
    readonly day: number;
  };

const sent = (day: number) => ({ signedAt: at(day, 5), submittedAt: at(day, 6) });

const attempts: readonly Attempt[] = [
  {
    id: demoDeploymentIds.confirmed,
    environment: "sepolia",
    day: 7,
    status: "confirmed",
    txHash: txHash("a1"),
    nonce: 0n,
    ...sent(7),
    confirmedAt: at(7, 47),
    registrySyncStatus: "registered",
  },
  {
    id: demoDeploymentIds.reverted,
    environment: "sepolia",
    day: 8,
    status: "failed",
    failureReason: "reverted",
    errorMessage: "The constructor reverted.",
    txHash: txHash("a2"),
    nonce: 1n,
    ...sent(8),
    failedAt: at(8, 30),
  },
  {
    id: demoDeploymentIds.blocked,
    environment: "local",
    day: 9,
    status: "failed",
    failureReason: "blocked_before_signing",
    errorMessage: "A check failed before signing.",
    txHash: null,
    nonce: null,
    failedAt: at(9, 3),
  },
  {
    id: demoDeploymentIds.pending,
    environment: "local",
    day: 10,
    status: "pending",
    stage: "submitted",
    txHash: txHash("a4"),
    nonce: 0n,
    ...sent(10),
  },
  {
    id: demoDeploymentIds.unknown,
    environment: "sepolia",
    day: 11,
    status: "unknown",
    txHash: txHash("a5"),
    nonce: 2n,
    ...sent(11),
    unknownAt: at(11, 90),
  },
];

const receipts = [
  { of: demoDeploymentIds.confirmed, receiptStatus: "success", block: 7842051n },
  { of: demoDeploymentIds.reverted, receiptStatus: "reverted", block: 7849120n },
] as const;

export const demoDeploymentsStep: DemoSeedStep = {
  async inspect(tx) {
    const ids = attempts.map((attempt) => attempt.id!);
    const stored = await tx
      .select({ projectId: deployments.projectId })
      .from(deployments)
      .where(inArray(deployments.id, ids));
    const sentRows = await tx
      .select({ id: transactions.id })
      .from(transactions)
      .where(inArray(transactions.deploymentId, ids));
    const registered = await tx
      .select({ id: registryEntries.id })
      .from(registryEntries)
      .where(inArray(registryEntries.deploymentId, ids));
    if (!stored.length && !sentRows.length && !registered.length) return "empty";
    // Statuses are not compared: the app may move a demo attempt on after seeding.
    return stored.length === ids.length &&
      stored.every((row) => row.projectId === projectId) &&
      sentRows.length === attempts.filter((attempt) => attempt.txHash).length &&
      registered.length === 1
      ? "complete"
      : "conflict";
  },
  async insert(tx) {
    for (const { environment, day, ...attempt } of attempts) {
      const target = demoEnvironments[environment];
      await tx.insert(deployments).values({
        projectId,
        runId: m1Ids.run128,
        artifactId: m1Ids.escrowArtifact,
        artifactSha256: run128Sha256.escrow,
        environmentId: target.id,
        network: target.network,
        chainId: target.chainId,
        walletId: target.walletId,
        walletAddress: target.walletAddress as Address,
        walletGeneration: 1,
        contractName: "Escrow",
        constructorArgs: [],
        valueWei: 0n,
        gasLimit: 700_000n,
        maxFeePerGasWei: 30_000_000_000n,
        maxPriorityFeePerGasWei: 1_000_000_000n,
        maxCostWei: 21_000_000_000_000_000n,
        requestedByUserId: fx.user.pm.id,
        correlationId: "demo-seed",
        createdAt: at(day),
        updatedAt: at(day),
        ...attempt,
      });
      if (!attempt.txHash) continue;
      const receipt = receipts.find((entry) => entry.of === attempt.id);
      await tx.insert(transactions).values({
        deploymentId: attempt.id!,
        projectId,
        environmentId: target.id,
        chainId: target.chainId,
        txHash: attempt.txHash,
        signerAddress: target.walletAddress as Address,
        nonce: attempt.nonce!,
        createdAt: at(day, 5),
        ...(receipt && {
          blockNumber: receipt.block,
          blockHash,
          confirmations: 2n,
          receiptStatus: receipt.receiptStatus,
          gasUsed: 612_480n,
          effectiveGasPriceWei: 20_100_000_000n,
          feeWei: 612_480n * 20_100_000_000n,
          receiptAt: at(day, 23),
        }),
      });
    }
    const confirmed = attempts[0]!;
    await tx.insert(registryEntries).values({
      projectId,
      deploymentId: demoDeploymentIds.confirmed,
      runId: m1Ids.run128,
      artifactId: m1Ids.escrowArtifact,
      environmentId: demoEnvironments.sepolia.id,
      network: demoEnvironments.sepolia.network,
      chainId: demoEnvironments.sepolia.chainId,
      contractName: "Escrow",
      version: 1,
      address: contractAddress,
      txHash: confirmed.txHash!,
      deployBlockNumber: receipts[0].block,
      deployBlockHash: blockHash,
    });
  },
};
