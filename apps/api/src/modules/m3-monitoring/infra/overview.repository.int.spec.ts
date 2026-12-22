import type {
  Address,
  ArtifactId,
  BlockHash,
  EnvironmentId,
  RegistryEntryId,
  TxHash,
} from "@chainops/contracts";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import type { Tx } from "../../../platform/db/database.service.js";
import { watchers } from "./tables/watchers.table.js";
import { watcherContexts } from "./tables/watcher-contexts.table.js";
import { contractEvents } from "./tables/contract-events.table.js";
import { OverviewRepository } from "./overview.repository.js";

const PROJECT = fx.project.chainVault.id;
const USER = fx.user.pm.id;
const HASH = `0x${"a".repeat(64)}` as BlockHash;
const TX_HASH = `0x${"c".repeat(64)}` as TxHash;
const repository = new OverviewRepository();

// Test fixture SQL only: build valid provider-owned references without importing their tables.
async function seedWatcher(
  tx: Tx,
  n: number,
  chainId: bigint,
  network: string,
  overrides: Partial<typeof watchers.$inferInsert> = {},
) {
  const config = randomUUID();
  const run = randomUUID();
  const artifact = randomUUID() as ArtifactId;
  const environment = randomUUID() as EnvironmentId;
  const wallet = randomUUID();
  const deployment = randomUUID();
  const registryEntry = randomUUID() as RegistryEntryId;
  const address = `0x${n.toString().padStart(40, "0")}` as Address;
  await tx.execute(sql`INSERT INTO pipeline.pipeline_configs
    (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
    VALUES (${config}, ${PROJECT}, ${n}, './', 'npm ci', 'compile', 'test', ${USER})`);
  await tx.execute(sql`INSERT INTO pipeline.pipeline_runs
    (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
    VALUES (${run}, ${PROJECT}, ${n}, 'manual', 'main', ${config}, ${`corr-m3-overview-${n}`}, ${USER})`);
  await tx.execute(sql`INSERT INTO pipeline.artifacts
    (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
    VALUES (${artifact}, ${run}, ${PROJECT}, ${`Contract${n}`}, 'C.sol', 'deployable', ${artifact}, ${"a".repeat(64)}, 100, '0.8.28', '{}'::jsonb)`);
  await tx.execute(sql`INSERT INTO pipeline.environments
    (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
    VALUES (${environment}, ${PROJECT}, ${`Env ${n}`}, ${network}, ${chainId}, 1, 'System or human approval', ${USER})`);
  await tx.execute(sql`INSERT INTO pipeline.deployer_wallets
    (id, environment_id, project_id, address, generation, key_source, status)
    VALUES (${wallet}, ${environment}, ${PROJECT}, ${address}, 1, 'builtin', 'active')`);
  await tx.execute(sql`INSERT INTO deploy.deployments
    (id, project_id, run_id, artifact_id, artifact_sha256, environment_id, network, chain_id,
     wallet_id, wallet_address, wallet_generation, contract_name, constructor_args, value_wei,
     gas_limit, max_fee_per_gas_wei, max_priority_fee_per_gas_wei, max_cost_wei,
     requested_by_user_id, status, stage, correlation_id)
    VALUES (${deployment}, ${PROJECT}, ${run}, ${artifact}, ${"a".repeat(64)}, ${environment}, ${network}, ${chainId},
      ${wallet}, ${address}, 1, ${`Contract${n}`}, '[]'::jsonb, 0, 500000, 2, 1, 1000000,
      ${USER}, 'confirmed', null, ${`corr-m3-overview-${n}`})`);
  await tx.execute(sql`INSERT INTO deploy.registry_entries
    (id, project_id, deployment_id, run_id, artifact_id, environment_id, network, chain_id,
     contract_name, version, address, tx_hash, deploy_block_number, deploy_block_hash)
    VALUES (${registryEntry}, ${PROJECT}, ${deployment}, ${run}, ${artifact}, ${environment}, ${network}, ${chainId},
      ${`Contract${n}`}, 1, ${address}, ${TX_HASH}, 10, ${HASH})`);
  const [watcher] = await tx
    .insert(watchers)
    .values({
      projectId: PROJECT,
      registryEntryId: registryEntry,
      environmentId: environment,
      chainId,
      contractAddress: address,
      startBlock: 10n,
      confirmations: 1,
      pollIntervalMs: 2000,
      lagThresholdBlocks: 5,
      ...overrides,
    })
    .returning();
  if (!watcher) throw new Error("Expected watcher");
  await tx.insert(watcherContexts).values({
    watcherId: watcher.id,
    organizationId: fx.org.chainOpsTeam.id,
    artifactId: artifact,
    contractName: `Contract${n}`,
  });
  return watcher;
}

const LOCAL = 31337n;
const SEPOLIA = 11155111n;

it("[#276] networksInTx lists the project's distinct chain ids, ascending", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    await seedWatcher(tx, 1, SEPOLIA, "sepolia");
    await seedWatcher(tx, 2, LOCAL, "local_hardhat");
    expect(await repository.networksInTx(tx, PROJECT)).toEqual(["31337", "11155111"]);
  }));

it("[#276] stateCountsInTx groups by state and reports the minimum checkpoint per group", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    await seedWatcher(tx, 1, LOCAL, "local_hardhat", {
      state: "active",
      lastIndexedBlock: 100n,
      lastIndexedBlockHash: HASH,
      checkpointSavedAt: new Date(),
    });
    await seedWatcher(tx, 2, LOCAL, "local_hardhat", {
      state: "active",
      lastIndexedBlock: 120n,
      lastIndexedBlockHash: HASH,
      checkpointSavedAt: new Date(),
    });
    await seedWatcher(tx, 3, LOCAL, "local_hardhat", {
      state: "lagging",
      lastIndexedBlock: 90n,
      lastIndexedBlockHash: HASH,
      checkpointSavedAt: new Date(),
    });
    await seedWatcher(tx, 4, SEPOLIA, "sepolia", { state: "disconnected" });
    const counts = await repository.stateCountsInTx(tx, PROJECT, LOCAL);
    expect(counts).toEqual(
      expect.arrayContaining([
        { state: "active", count: 2, minLastIndexedBlock: "100" },
        { state: "lagging", count: 1, minLastIndexedBlock: "90" },
      ]),
    );
    expect(counts.find((row) => row.state === "disconnected")).toBeUndefined();
  }));

it("[#276] eventsIndexed24hInTx counts only valid events within the past 24 hours, per network", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const watcher = await seedWatcher(tx, 1, LOCAL, "local_hardhat", { state: "active" });
    const base = {
      watcherId: watcher.id,
      txHash: TX_HASH,
      blockHash: HASH,
      logIndex: 0n,
      transactionIndex: 0n,
      rawLog: {},
    };
    const now = new Date();
    await tx.insert(contractEvents).values([
      {
        ...base,
        blockNumber: 1n,
        blockTime: new Date(now.getTime() - 3_600_000),
        eventName: "Deposited",
      },
      {
        ...base,
        blockNumber: 2n,
        logIndex: 1n,
        blockTime: new Date(now.getTime() - 2 * 3_600_000),
        eventName: "Released",
      },
      {
        ...base,
        blockNumber: 3n,
        logIndex: 2n,
        blockTime: new Date(now.getTime() - 30 * 3_600_000),
        eventName: "Deposited",
      },
      {
        ...base,
        blockNumber: 4n,
        logIndex: 3n,
        blockTime: new Date(now.getTime() - 3_600_000),
        eventName: "Deposited",
        isInvalidated: true,
        invalidatedAt: now,
      },
    ]);
    expect(await repository.eventsIndexed24hInTx(tx, PROJECT, LOCAL)).toBe(2);
    expect(await repository.eventsIndexed24hInTx(tx, PROJECT, SEPOLIA)).toBe(0);
  }));

it("[#276] throughputInTx buckets valid events by hour and event type", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const watcher = await seedWatcher(tx, 1, LOCAL, "local_hardhat", { state: "active" });
    const base = {
      watcherId: watcher.id,
      txHash: TX_HASH,
      blockHash: HASH,
      logIndex: 0n,
      transactionIndex: 0n,
      rawLog: {},
    };
    const hourStart = new Date();
    hourStart.setUTCMinutes(0, 0, 0);
    const bucket = new Date(hourStart.getTime() - 3_600_000);
    await tx.insert(contractEvents).values([
      { ...base, blockNumber: 1n, blockTime: bucket, eventName: "Deposited" },
      {
        ...base,
        blockNumber: 2n,
        logIndex: 1n,
        blockTime: new Date(bucket.getTime() + 5 * 60_000),
        eventName: "Deposited",
      },
      { ...base, blockNumber: 3n, logIndex: 2n, blockTime: bucket, eventName: null },
    ]);
    const rows = await repository.throughputInTx(tx, PROJECT, LOCAL);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ eventName: "Deposited", count: 2 }),
        expect.objectContaining({ eventName: null, count: 1 }),
      ]),
    );
  }));

it("[#276] monitoredContractsInTx returns contract identity, subscribed-event count and the total", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const a = await seedWatcher(tx, 1, LOCAL, "local_hardhat", {
      state: "active",
      lastIndexedBlock: 100n,
      lastIndexedBlockHash: HASH,
      checkpointSavedAt: new Date(),
    });
    await seedWatcher(tx, 2, LOCAL, "local_hardhat", { state: "lagging" });
    await seedWatcher(tx, 3, SEPOLIA, "sepolia", { state: "active" });
    const page = await repository.monitoredContractsInTx(tx, PROJECT, LOCAL, 1);
    expect(page.total).toBe(2);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({
      watcherId: a.id,
      contractName: "Contract1",
      chainId: LOCAL,
      eventCount: 0,
      lastIndexedBlock: 100n,
      state: "active",
    });
  }));
