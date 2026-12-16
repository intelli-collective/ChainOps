import type { Address, BlockHash, DeploymentAttemptId, m1, TxHash } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { randomBytes, randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import {
  escrowArtifactRef,
  hardhatAccount0Address,
  localEnvironment,
  m1Ids,
} from "../../../../test/support/stand-ins/m1/index.js";
import type { Tx } from "../../../platform/db/database.service.js";
import { DeploymentsRepository, type DeploymentRow } from "./deployments.repository.js";
import { deployments } from "./tables/deployments.table.js";
import { transactions } from "./tables/transactions.table.js";

const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = localEnvironment.walletId!;
const blockHash = ("0x" + "bb".repeat(32)) as BlockHash;
const contractAddress = ("0x" + "cc".repeat(20)) as Address;

const uniqueTxHash = (): TxHash => ("0x" + randomBytes(32).toString("hex")) as TxHash;

let fixture: RollbackFixture;
let tx: Tx;
const repo = new DeploymentsRepository();

beforeEach(async () => {
  fixture = await openRollbackTx();
  tx = fixture.tx;
  await seedTenancy(tx);
  await seedRun128(tx);
  await tx.execute(sql`
    INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
    VALUES (${m1Ids.localEnvironment}, ${projectId}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${userId})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
    VALUES (${walletId}, ${m1Ids.localEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'builtin', 'active')
  `);
});

afterEach(async () => {
  await fixture.rollback();
});

async function seedAttemptWithTx(
  overrides: Partial<typeof deployments.$inferInsert> = {},
): Promise<DeploymentRow> {
  const id = randomUUID() as DeploymentAttemptId;
  const txHash = overrides.txHash ?? uniqueTxHash();
  const [row] = await tx
    .insert(deployments)
    .values({
      id,
      projectId,
      runId: m1Ids.run128,
      artifactId: escrowArtifactRef.artifactId,
      artifactSha256: escrowArtifactRef.sha256,
      environmentId: m1Ids.localEnvironment,
      network: "local_hardhat",
      chainId: 31337n,
      walletId,
      walletAddress: hardhatAccount0Address,
      walletGeneration: 1,
      contractName: "Escrow",
      constructorArgs: [],
      valueWei: 0n,
      gasLimit: 600_000n,
      maxFeePerGasWei: 3_000_000_000n,
      maxPriorityFeePerGasWei: 1_000_000_000n,
      maxCostWei: 1_800_000_000_000_000n,
      requestedByUserId: userId,
      status: "pending",
      stage: "submitted",
      nonce: 1n,
      txHash,
      rawSignedTx: "0xdeadbeef",
      signedAt: new Date(),
      submittedAt: new Date(),
      correlationId: "corr-repo-228",
      ...overrides,
    })
    .returning();

  await tx.insert(transactions).values({
    deploymentId: id,
    projectId,
    environmentId: m1Ids.localEnvironment,
    chainId: 31337n,
    txHash,
    signerAddress: hardhatAccount0Address,
    nonce: 1n,
  });

  return row!;
}

function makeReceipt(txHash: TxHash, status: "success" | "reverted" = "success"): m1.RpcReceipt {
  return {
    txHash,
    status,
    blockNumber: 42n,
    blockHash,
    contractAddress: status === "success" ? contractAddress : null,
    gasUsed: 150_000n,
    effectiveGasPriceWei: 2_000_000_000n,
    from: hardhatAccount0Address,
    to: null,
  };
}

describe("DeploymentsRepository confirmation CAS (#228)", () => {
  it("[#228] recordConfirmingInTx transitions submitted -> confirming and updates receipt on repeated polls", async () => {
    const row = await seedAttemptWithTx({ stage: "submitted" });
    const receipt = makeReceipt(row.txHash!, "success");

    expect(await repo.recordConfirmingInTx(tx, row, { receipt, confirmations: 1n })).toBe(true);

    const afterFirst = await repo.findByProjectAndIdInTx(tx, projectId, row.id);
    const txFirst = await repo.findTransactionByDeploymentInTx(tx, projectId, row.id);
    expect(afterFirst).toMatchObject({ status: "pending", stage: "confirming" });
    expect(txFirst).toMatchObject({
      blockNumber: 42n,
      blockHash,
      confirmations: 1n,
      receiptStatus: "success",
      gasUsed: 150_000n,
      effectiveGasPriceWei: 2_000_000_000n,
      feeWei: 300_000_000_000_000n,
    });
    expect(txFirst?.receiptAt).toBeInstanceOf(Date);
    expect(txFirst?.receipt).toMatchObject({
      contractAddress,
      blockNumber: "42",
      gasUsed: "150000",
      effectiveGasPriceWei: "2000000000",
    });

    // Second poll while already confirming updates confirmation count without clearing receiptAt.
    expect(await repo.recordConfirmingInTx(tx, afterFirst!, { receipt, confirmations: 2n })).toBe(
      true,
    );
    const txSecond = await repo.findTransactionByDeploymentInTx(tx, projectId, row.id);
    expect(txSecond?.confirmations).toBe(2n);
    expect(txSecond?.receiptAt?.getTime()).toBe(txFirst?.receiptAt?.getTime());
  });

  it("[#228] markConfirmedInTx transitions submitted -> confirmed with sync_pending and receipt", async () => {
    const row = await seedAttemptWithTx({ stage: "submitted" });
    const receipt = makeReceipt(row.txHash!, "success");

    expect(await repo.markConfirmedInTx(tx, row, { receipt, confirmations: 1n })).toBe(true);

    const updated = await repo.findByProjectAndIdInTx(tx, projectId, row.id);
    const txRow = await repo.findTransactionByDeploymentInTx(tx, projectId, row.id);
    expect(updated).toMatchObject({
      status: "confirmed",
      stage: null,
      registrySyncStatus: "sync_pending",
    });
    expect(updated?.confirmedAt).toBeInstanceOf(Date);
    expect(txRow).toMatchObject({
      confirmations: 1n,
      receiptStatus: "success",
      blockNumber: 42n,
    });
  });

  it("[#228] markRevertedInTx transitions submitted/confirming -> failed (reverted) and saves receipt", async () => {
    const row = await seedAttemptWithTx({ stage: "confirming" });
    const receipt = makeReceipt(row.txHash!, "reverted");

    expect(
      await repo.markRevertedInTx(tx, row, { receipt, confirmations: 1n }, "Transaction reverted."),
    ).toBe(true);

    const updated = await repo.findByProjectAndIdInTx(tx, projectId, row.id);
    const txRow = await repo.findTransactionByDeploymentInTx(tx, projectId, row.id);
    expect(updated).toMatchObject({
      status: "failed",
      stage: null,
      failureReason: "reverted",
      errorMessage: "Transaction reverted.",
    });
    expect(updated?.failedAt).toBeInstanceOf(Date);
    expect(txRow?.receiptStatus).toBe("reverted");
  });

  it("[#228] CAS methods return false and leave non-pending or queued attempts untouched", async () => {
    const queued = await seedAttemptWithTx({ status: "pending", stage: "queued" });
    const confirmed = await seedAttemptWithTx({
      status: "confirmed",
      stage: null,
      confirmedAt: new Date(),
    });
    const receipt = makeReceipt(queued.txHash!, "success");

    expect(await repo.recordConfirmingInTx(tx, queued, { receipt, confirmations: 1n })).toBe(false);
    expect(await repo.markConfirmedInTx(tx, confirmed, { receipt, confirmations: 2n })).toBe(false);
    expect(
      await repo.markRevertedInTx(tx, confirmed, { receipt, confirmations: 1n }, "Reverted"),
    ).toBe(false);
    expect(await repo.markSubmittedOrConfirmingUnknownInTx(tx, confirmed)).toBe(false);

    const queuedTx = await repo.findTransactionByDeploymentInTx(tx, projectId, queued.id);
    expect(queuedTx?.receiptStatus).toBeNull();
    expect(queuedTx?.confirmations).toBeNull();
  });
});
