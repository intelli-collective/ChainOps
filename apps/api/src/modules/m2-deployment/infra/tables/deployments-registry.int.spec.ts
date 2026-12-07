import type {
  Address,
  ArtifactId,
  BlockHash,
  DeploymentAttemptId,
  EnvironmentId,
  ProjectId,
  RunId,
  TxHash,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../../test/support/m5/permission-real.js";
import type { Tx } from "../../../../platform/db/database.service.js";
import { deployments } from "./deployments.table.js";
import { registryEntries } from "./registry-entries.table.js";
import { transactions } from "./transactions.table.js";

const PROJECT_ID = fx.project.chainVault.id;
const USER_ID = fx.user.pm.id;
const WALLET_ADDRESS = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266" as Address;
const SHA256 = "a".repeat(64);
const TX_HASH_1 = `0x${"1".repeat(64)}` as TxHash;
const TX_HASH_2 = `0x${"2".repeat(64)}` as TxHash;
const BLOCK_HASH = `0x${"b".repeat(64)}` as BlockHash;
const CONTRACT_ADDR = "0x1111111111111111111111111111111111111111" as Address;

async function seedM1Parents(tx: Tx) {
  await seedTenancy(tx);
  const configId = randomUUID();
  const runId = randomUUID() as RunId;
  const artifactId = randomUUID() as ArtifactId;
  const environmentId = randomUUID() as EnvironmentId;
  const walletId = randomUUID();

  await tx.execute(sql`
    INSERT INTO pipeline.pipeline_configs (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
    VALUES (${configId}, ${PROJECT_ID}, 1, './', 'npm ci', 'npx hardhat compile', 'npx hardhat test', ${USER_ID})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.pipeline_runs (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
    VALUES (${runId}, ${PROJECT_ID}, 1, 'manual', 'main', ${configId}, 'corr-m2-test', ${USER_ID})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.artifacts (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
    VALUES (${artifactId}, ${runId}, ${PROJECT_ID}, 'Escrow', 'contracts/Escrow.sol', 'deployable', 'artifact-key', ${SHA256}, 100, '0.8.28', '{}'::jsonb)
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.environments (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
    VALUES (${environmentId}, ${PROJECT_ID}, 'Local', 'local_hardhat', 31337, 1, 'System or human approval', ${USER_ID})
  `);
  await tx.execute(sql`
    INSERT INTO pipeline.deployer_wallets (id, environment_id, project_id, address, generation, key_source, status)
    VALUES (${walletId}, ${environmentId}, ${PROJECT_ID}, ${WALLET_ADDRESS}, 1, 'builtin', 'active')
  `);

  return { runId, artifactId, environmentId, walletId };
}

async function insertConfirmedDeployment(
  tx: Tx,
  parents: Awaited<ReturnType<typeof seedM1Parents>>,
  txHash: TxHash,
  nonce: bigint,
) {
  const [dep] = await tx
    .insert(deployments)
    .values({
      projectId: PROJECT_ID,
      runId: parents.runId,
      artifactId: parents.artifactId,
      artifactSha256: SHA256,
      environmentId: parents.environmentId,
      network: "local_hardhat",
      chainId: 31337n,
      walletId: parents.walletId,
      walletAddress: WALLET_ADDRESS,
      walletGeneration: 1,
      contractName: "Escrow",
      constructorArgs: [],
      valueWei: 0n,
      gasLimit: 500_000n,
      maxFeePerGasWei: 2_000_000_000n,
      maxPriorityFeePerGasWei: 1_000_000_000n,
      maxCostWei: 1_000_000_000_000_000n,
      requestedByUserId: USER_ID,
      status: "confirmed",
      stage: null,
      nonce,
      txHash,
      registrySyncStatus: "registered",
      correlationId: "corr-m2-test",
    })
    .returning();
  if (!dep) throw new Error("Expected deployment");
  return dep;
}

it("[AC-T-M2-002] refuses duplicate Registry version for the same family and two active entries", () =>
  withRollbackTx(async (tx) => {
    const parents = await seedM1Parents(tx);
    const dep1 = await insertConfirmedDeployment(tx, parents, TX_HASH_1, 0n);
    const dep2 = await insertConfirmedDeployment(tx, parents, TX_HASH_2, 1n);

    const [txRow] = await tx
      .insert(transactions)
      .values({
        deploymentId: dep1.id,
        projectId: PROJECT_ID,
        environmentId: parents.environmentId,
        chainId: 31337n,
        txHash: TX_HASH_1,
        signerAddress: WALLET_ADDRESS,
        nonce: 0n,
        blockNumber: 10n,
        blockHash: BLOCK_HASH,
        confirmations: 1n,
        receiptStatus: "success",
        gasUsed: 250_000n,
        effectiveGasPriceWei: 1_500_000_000n,
        feeWei: 375_000_000_000_000n,
      })
      .returning();
    expect(txRow?.deploymentId).toBe(dep1.id);

    await tx.insert(registryEntries).values({
      projectId: PROJECT_ID,
      deploymentId: dep1.id,
      runId: parents.runId,
      artifactId: parents.artifactId,
      environmentId: parents.environmentId,
      network: "local_hardhat",
      chainId: 31337n,
      contractName: "Escrow",
      version: 1,
      address: CONTRACT_ADDR,
      txHash: TX_HASH_1,
      deployBlockNumber: 10n,
      deployBlockHash: BLOCK_HASH,
      status: "active",
    });

    // Duplicate (project_id, environment_id, contract_name, version=1) must fail.
    await expect(
      tx.insert(registryEntries).values({
        projectId: PROJECT_ID,
        deploymentId: dep2.id,
        runId: parents.runId,
        artifactId: parents.artifactId,
        environmentId: parents.environmentId,
        network: "local_hardhat",
        chainId: 31337n,
        contractName: "Escrow",
        version: 1,
        address: CONTRACT_ADDR,
        txHash: TX_HASH_2,
        deployBlockNumber: 11n,
        deployBlockHash: BLOCK_HASH,
        status: "superseded",
      }),
    ).rejects.toThrow();

    // Second active entry for the same family (even with version=2) must fail.
    await expect(
      tx.insert(registryEntries).values({
        projectId: PROJECT_ID,
        deploymentId: dep2.id,
        runId: parents.runId,
        artifactId: parents.artifactId,
        environmentId: parents.environmentId,
        network: "local_hardhat",
        chainId: 31337n,
        contractName: "Escrow",
        version: 2,
        address: CONTRACT_ADDR,
        txHash: TX_HASH_2,
        deployBlockNumber: 11n,
        deployBlockHash: BLOCK_HASH,
        status: "active",
      }),
    ).rejects.toThrow();
  }));

it("[AC-T-M2-002] enforces cross-schema foreign keys on deployments, transactions and registry_entries", () =>
  withRollbackTx(async (tx) => {
    const parents = await seedM1Parents(tx);

    const fkRows = await tx.execute<{ constraint_name: string }>(sql`
      SELECT constraint_name
      FROM information_schema.table_constraints
      WHERE table_schema = 'deploy' AND constraint_type = 'FOREIGN KEY'
    `);
    const fkNames = fkRows.rows.map((r) => r.constraint_name);
    for (const expected of [
      "deployments_project_id_fkey",
      "deployments_run_id_fkey",
      "deployments_artifact_id_fkey",
      "deployments_environment_id_fkey",
      "deployments_wallet_id_fkey",
      "deployments_requested_by_user_id_fkey",
      "transactions_deployment_id_fkey",
      "transactions_project_id_fkey",
      "transactions_environment_id_fkey",
      "registry_entries_deployment_id_fkey",
      "registry_entries_project_id_fkey",
      "registry_entries_run_id_fkey",
      "registry_entries_artifact_id_fkey",
      "registry_entries_environment_id_fkey",
    ]) {
      expect(fkNames).toContain(expected);
    }

    // Attempting to insert with a non-existent project_id fails FK check.
    await expect(
      tx.insert(deployments).values({
        id: randomUUID() as DeploymentAttemptId,
        projectId: randomUUID() as ProjectId,
        runId: parents.runId,
        artifactId: parents.artifactId,
        artifactSha256: SHA256,
        environmentId: parents.environmentId,
        network: "local_hardhat",
        chainId: 31337n,
        walletId: parents.walletId,
        walletAddress: WALLET_ADDRESS,
        walletGeneration: 1,
        contractName: "Escrow",
        constructorArgs: [],
        valueWei: 0n,
        gasLimit: 500_000n,
        maxFeePerGasWei: 2_000_000_000n,
        maxPriorityFeePerGasWei: 1_000_000_000n,
        maxCostWei: 1_000_000_000_000_000n,
        requestedByUserId: USER_ID,
        status: "pending",
        stage: "queued",
        correlationId: "corr-m2-fk",
      }),
    ).rejects.toThrow();
  }));
