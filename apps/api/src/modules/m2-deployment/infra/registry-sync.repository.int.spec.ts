import type { Address, BlockHash, DeploymentAttemptId, Network, TxHash } from "@chainops/contracts";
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
  sepoliaEnvironment,
} from "../../../../test/support/stand-ins/m1/index.js";
import type { Tx } from "../../../platform/db/database.service.js";
import type { DeploymentRow } from "./deployments.repository.js";
import { RegistrySyncRepository } from "./registry-sync.repository.js";
import { deployments } from "./tables/deployments.table.js";
import { registryEntries } from "./tables/registry-entries.table.js";

const projectId = fx.project.chainVault.id;
const userId = fx.user.developer.id;
const walletId = localEnvironment.walletId!;
const sepoliaWalletId = sepoliaEnvironment.walletId!;

const uniqueTxHash = (): TxHash => ("0x" + randomBytes(32).toString("hex")) as TxHash;
const uniqueAddress = (): Address => ("0x" + randomBytes(20).toString("hex")) as Address;
const blockHash = ("0x" + "bb".repeat(32)) as BlockHash;

let fixture: RollbackFixture;
let tx: Tx;
const repo = new RegistrySyncRepository();

beforeEach(async () => {
  fixture = await openRollbackTx();
  tx = fixture.tx;
  await seedTenancy(tx);
  await seedRun128(tx);
  await tx.execute(sql`
    INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
    VALUES
      (${m1Ids.localEnvironment}, ${projectId}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${userId}),
      (${m1Ids.sepoliaEnvironment}, ${projectId}, 'Sepolia', 'sepolia', 11155111, 2, 'Human approval', ${userId})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
    VALUES
      (${walletId}, ${m1Ids.localEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'builtin', 'active'),
      (${sepoliaWalletId}, ${m1Ids.sepoliaEnvironment}, ${projectId}, ${hardhatAccount0Address}, 1, 'generated', 'active')
  `);
});

afterEach(async () => {
  await fixture.rollback();
});

async function seedConfirmedAttempt(
  overrides: Partial<typeof deployments.$inferInsert> = {},
): Promise<DeploymentRow> {
  const id = randomUUID() as DeploymentAttemptId;
  const environmentId = overrides.environmentId ?? m1Ids.localEnvironment;
  const network: Network = overrides.network ?? "local_hardhat";
  const chainId = overrides.chainId ?? 31337n;
  const [row] = await tx
    .insert(deployments)
    .values({
      id,
      projectId,
      runId: m1Ids.run128,
      artifactId: escrowArtifactRef.artifactId,
      artifactSha256: escrowArtifactRef.sha256,
      environmentId,
      network,
      chainId,
      walletId: environmentId === m1Ids.sepoliaEnvironment ? sepoliaWalletId : walletId,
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
      status: "confirmed",
      stage: null,
      nonce: 1n,
      rawSignedTx: "0xdeadbeef",
      txHash: uniqueTxHash(),
      signedAt: new Date(),
      submittedAt: new Date(),
      confirmedAt: new Date(),
      registrySyncStatus: "sync_pending",
      correlationId: "corr-reg-repo-244",
      ...overrides,
    })
    .returning();
  return row!;
}

describe("RegistrySyncRepository (#244)", () => {
  it("[#244] registers v1 active, then v2 supersedes v1 with supersededByEntryId and leaves reset entries alone", async () => {
    const attempt0 = await seedConfirmedAttempt({ registrySyncStatus: "registered" });
    await tx.insert(registryEntries).values({
      projectId,
      deploymentId: attempt0.id,
      runId: attempt0.runId,
      artifactId: attempt0.artifactId,
      environmentId: attempt0.environmentId,
      network: attempt0.network,
      chainId: attempt0.chainId,
      contractName: attempt0.contractName,
      version: 1,
      address: uniqueAddress(),
      txHash: attempt0.txHash!,
      deployBlockNumber: 5n,
      deployBlockHash: blockHash,
      status: "local_network_reset",
      resetDetectedAt: new Date(),
    });

    const attempt1 = await seedConfirmedAttempt();
    expect(await repo.markSyncRegisteredInTx(tx, attempt1)).toBe(true);
    const v2 = await repo.registerEntryInTx(tx, {
      projectId,
      deploymentId: attempt1.id,
      runId: attempt1.runId,
      artifactId: attempt1.artifactId,
      environmentId: attempt1.environmentId,
      network: attempt1.network,
      chainId: attempt1.chainId,
      contractName: attempt1.contractName,
      address: uniqueAddress(),
      txHash: attempt1.txHash!,
      deployBlockNumber: 10n,
      deployBlockHash: blockHash,
    });
    expect(v2.entry.version).toBe(2);
    expect(v2.entry.status).toBe("active");
    expect(v2.supersededEntryId).toBeNull();

    const attempt2 = await seedConfirmedAttempt();
    expect(await repo.markSyncRegisteredInTx(tx, attempt2)).toBe(true);
    const v3 = await repo.registerEntryInTx(tx, {
      projectId,
      deploymentId: attempt2.id,
      runId: attempt2.runId,
      artifactId: attempt2.artifactId,
      environmentId: attempt2.environmentId,
      network: attempt2.network,
      chainId: attempt2.chainId,
      contractName: attempt2.contractName,
      address: uniqueAddress(),
      txHash: attempt2.txHash!,
      deployBlockNumber: 12n,
      deployBlockHash: blockHash,
    });
    expect(v3.entry.version).toBe(3);
    expect(v3.entry.status).toBe("active");
    expect(v3.supersededEntryId).toBe(v2.entry.id);

    const oldReset = await repo.findExistingEntryByDeploymentInTx(tx, projectId, attempt0.id);
    const oldActive = await repo.findExistingEntryByDeploymentInTx(tx, projectId, attempt1.id);
    expect(oldReset?.status).toBe("local_network_reset");
    expect(oldActive?.status).toBe("superseded");
    expect(oldActive?.supersededByEntryId).toBe(v3.entry.id);
    expect(oldActive?.supersededAt).toBeInstanceOf(Date);
  });

  it("[#244] another environment is a separate family starting at v1", async () => {
    const localAttempt = await seedConfirmedAttempt();
    await repo.registerEntryInTx(tx, {
      projectId,
      deploymentId: localAttempt.id,
      runId: localAttempt.runId,
      artifactId: localAttempt.artifactId,
      environmentId: m1Ids.localEnvironment,
      network: "local_hardhat",
      chainId: 31337n,
      contractName: "Escrow",
      address: uniqueAddress(),
      txHash: localAttempt.txHash!,
      deployBlockNumber: 10n,
      deployBlockHash: blockHash,
    });

    const sepoliaAttempt = await seedConfirmedAttempt({
      environmentId: m1Ids.sepoliaEnvironment,
      network: "sepolia",
      chainId: 11155111n,
    });
    const sepoliaEntry = await repo.registerEntryInTx(tx, {
      projectId,
      deploymentId: sepoliaAttempt.id,
      runId: sepoliaAttempt.runId,
      artifactId: sepoliaAttempt.artifactId,
      environmentId: m1Ids.sepoliaEnvironment,
      network: "sepolia",
      chainId: 11155111n,
      contractName: "Escrow",
      address: uniqueAddress(),
      txHash: sepoliaAttempt.txHash!,
      deployBlockNumber: 20n,
      deployBlockHash: blockHash,
    });

    expect(sepoliaEntry.entry.version).toBe(1);
    expect(sepoliaEntry.supersededEntryId).toBeNull();
  });

  it("[#244] CAS methods return false when attempt is not confirmed + sync_pending", async () => {
    const registered = await seedConfirmedAttempt({ registrySyncStatus: "registered" });
    expect(await repo.markSyncRegisteredInTx(tx, registered)).toBe(false);
    expect(await repo.markSyncFailedInTx(tx, projectId, registered.id)).toBe(false);

    const pending = await seedConfirmedAttempt({ registrySyncStatus: "sync_pending" });
    expect(await repo.markSyncFailedInTx(tx, projectId, pending.id)).toBe(true);
    expect(await repo.markSyncRegisteredInTx(tx, pending)).toBe(false);
  });
});
