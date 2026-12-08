import type {
  Address,
  BlockHash,
  EnvironmentId,
  RegistryEntryId,
  TxHash,
  WatcherState,
} from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../../test/support/m5/permission-real.js";
import type { Tx } from "../../../../platform/db/database.service.js";
import { contractEvents } from "./contract-events.table.js";
import { watcherSubscriptions } from "./watcher-subscriptions.table.js";
import { watchers } from "./watchers.table.js";

const PROJECT = fx.project.chainVault.id;
const USER = fx.user.pm.id;
const ADDRESS = `0x${"1".repeat(40)}` as Address;
const HASH = `0x${"a".repeat(64)}` as BlockHash;
const OTHER_HASH = `0x${"b".repeat(64)}` as BlockHash;
const TX_HASH = `0x${"c".repeat(64)}` as TxHash;

// Test fixture SQL only: build valid provider-owned references without importing their tables.
async function seedTarget(tx: Tx, number = 1) {
  const config = randomUUID();
  const run = randomUUID();
  const artifact = randomUUID();
  const environment = randomUUID() as EnvironmentId;
  const wallet = randomUUID();
  const deployment = randomUUID();
  const registryEntry = randomUUID() as RegistryEntryId;
  await tx.execute(sql`INSERT INTO pipeline.pipeline_configs
    (id, project_id, version, root_directory, install_command, build_command, test_command, created_by_user_id)
    VALUES (${config}, ${PROJECT}, ${number}, './', 'npm ci', 'compile', 'test', ${USER})`);
  await tx.execute(sql`INSERT INTO pipeline.pipeline_runs
    (id, project_id, run_number, trigger, branch, config_version_id, correlation_id, triggered_by_user_id)
    VALUES (${run}, ${PROJECT}, ${number}, 'manual', 'main', ${config}, 'corr-m3-schema', ${USER})`);
  await tx.execute(sql`INSERT INTO pipeline.artifacts
    (id, run_id, project_id, contract_name, source_file, kind, storage_key, sha256, size_bytes, compiler_version, compiler_settings)
    VALUES (${artifact}, ${run}, ${PROJECT}, 'ChainVault', 'ChainVault.sol', 'deployable', ${artifact}, ${"a".repeat(64)}, 100, '0.8.28', '{}'::jsonb)`);
  await tx.execute(sql`INSERT INTO pipeline.environments
    (id, project_id, name, network, chain_id, confirmations, deploy_rule_summary, created_by_user_id)
    VALUES (${environment}, ${PROJECT}, ${`Local ${number}`}, 'local_hardhat', 31337, 1, 'System or human approval', ${USER})`);
  await tx.execute(sql`INSERT INTO pipeline.deployer_wallets
    (id, environment_id, project_id, address, generation, key_source, status)
    VALUES (${wallet}, ${environment}, ${PROJECT}, ${ADDRESS}, 1, 'builtin', 'active')`);
  await tx.execute(sql`INSERT INTO deploy.deployments
    (id, project_id, run_id, artifact_id, artifact_sha256, environment_id, network, chain_id,
     wallet_id, wallet_address, wallet_generation, contract_name, constructor_args, value_wei,
     gas_limit, max_fee_per_gas_wei, max_priority_fee_per_gas_wei, max_cost_wei,
     requested_by_user_id, status, stage, correlation_id)
    VALUES (${deployment}, ${PROJECT}, ${run}, ${artifact}, ${"a".repeat(64)}, ${environment}, 'local_hardhat', 31337,
      ${wallet}, ${ADDRESS}, 1, 'ChainVault', '[]'::jsonb, 0, 500000, 2, 1, 1000000,
      ${USER}, 'confirmed', null, 'corr-m3-schema')`);
  await tx.execute(sql`INSERT INTO deploy.registry_entries
    (id, project_id, deployment_id, run_id, artifact_id, environment_id, network, chain_id,
     contract_name, version, address, tx_hash, deploy_block_number, deploy_block_hash)
    VALUES (${registryEntry}, ${PROJECT}, ${deployment}, ${run}, ${artifact}, ${environment}, 'local_hardhat', 31337,
      'ChainVault', 1, ${ADDRESS}, ${TX_HASH}, 10, ${HASH})`);
  return {
    projectId: PROJECT,
    registryEntryId: registryEntry,
    environmentId: environment,
    chainId: 31337n,
    contractAddress: ADDRESS,
    startBlock: 10n,
    confirmations: 1,
    pollIntervalMs: 2000,
    lagThresholdBlocks: 5,
  } satisfies typeof watchers.$inferInsert;
}

type Savepoint = Parameters<Parameters<Tx["transaction"]>[0]>[0];

async function rejectsConstraint(
  tx: Tx,
  body: (savepoint: Savepoint) => Promise<unknown>,
  constraint: string,
  code = "23514",
) {
  // PostgreSQL aborts a transaction after a violation; isolate each negative assertion.
  await expect(tx.transaction(body)).rejects.toMatchObject({ cause: { code, constraint } });
}

it("[AC-T-M3-002] creates one UUIDv7 watcher per Registry entry and keeps bigint checkpoints", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const target = await seedTarget(tx);
    const [watcher] = await tx.insert(watchers).values(target).returning();
    expect(watcher).toMatchObject({ state: "starting", pauseReason: null, lastIndexedBlock: null });
    expect(watcher?.id[14]).toBe("7");
    await rejectsConstraint(
      tx,
      (sp) => sp.insert(watchers).values(target),
      "watchers_registry_entry_id_key",
      "23505",
    );
    const height = 9007199254740993n;
    const [updated] = await tx
      .update(watchers)
      .set({ lastIndexedBlock: height, lastIndexedBlockHash: HASH, checkpointSavedAt: sql`now()` })
      .returning();
    expect(updated?.lastIndexedBlock).toBe(height);
  }));

it("[AC-T-M3-002] accepts six watcher states and rejects incident states and inconsistent pause/checkpoint data", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const target = await seedTarget(tx);
    await tx.insert(watchers).values(target);
    for (const state of ["starting", "active", "lagging", "disconnected", "error"] as const) {
      await tx.update(watchers).set({ state });
    }
    for (const pauseReason of [
      "user",
      "project_archived",
      "superseded",
      "local_network_reset",
    ] as const) {
      await tx.update(watchers).set({ state: "paused", pauseReason });
    }
    await tx.update(watchers).set({ state: "active", pauseReason: null });
    await rejectsConstraint(
      tx,
      (sp) => sp.update(watchers).set({ state: "retrying" as WatcherState }),
      "watchers_state_check",
    );
    await rejectsConstraint(
      tx,
      (sp) => sp.update(watchers).set({ state: "paused" }),
      "watchers_paused_reason_check",
    );
    await rejectsConstraint(
      tx,
      (sp) => sp.update(watchers).set({ pauseReason: "user" }),
      "watchers_paused_reason_check",
    );
    await rejectsConstraint(
      tx,
      (sp) => sp.update(watchers).set({ lastIndexedBlock: 12n }),
      "watchers_checkpoint_check",
    );
    await rejectsConstraint(
      tx,
      (sp) => sp.update(watchers).set({ confirmations: 0 }),
      "watchers_confirmations_check",
    );
    await rejectsConstraint(
      tx,
      (sp) => sp.update(watchers).set({ pollIntervalMs: 0 }),
      "watchers_poll_interval_ms_check",
    );
  }));

it("[AC-T-M3-002] enforces all provider foreign keys and preserves referenced watchers", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const target = await seedTarget(tx);
    for (const [field, constraint] of [
      ["projectId", "watchers_project_id_fkey"],
      ["registryEntryId", "watchers_registry_entry_id_fkey"],
      ["environmentId", "watchers_environment_id_fkey"],
      ["createdByUserId", "watchers_created_by_user_id_fkey"],
    ] as const) {
      await rejectsConstraint(
        tx,
        (sp) => sp.insert(watchers).values({ ...target, [field]: randomUUID() }),
        constraint,
        "23503",
      );
    }
    const [watcher] = await tx.insert(watchers).values(target).returning();
    if (!watcher) throw new Error("Expected watcher");
    const subscription = {
      watcherId: watcher.id,
      eventSignature: "Transfer(address,address,uint256)",
    };
    await tx.insert(watcherSubscriptions).values(subscription);
    await rejectsConstraint(
      tx,
      (sp) => sp.insert(watcherSubscriptions).values(subscription),
      "watcher_subscriptions_watcher_id_event_signature_key",
      "23505",
    );
    await rejectsConstraint(
      tx,
      (sp) => sp.delete(watchers).where(eq(watchers.id, watcher.id)),
      "watcher_subscriptions_watcher_id_fkey",
      "23001",
    );
  }));

it("[AC-M3.2.F02-01] deduplicates logs within a watcher, scopes to environments and preserves reorg evidence", () =>
  withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    const [first] = await tx
      .insert(watchers)
      .values(await seedTarget(tx))
      .returning();
    const [second] = await tx
      .insert(watchers)
      .values(await seedTarget(tx, 2))
      .returning();
    if (!first || !second) throw new Error("Expected watchers");
    const event = {
      watcherId: first.id,
      txHash: TX_HASH,
      blockNumber: 9007199254740993n,
      blockHash: HASH,
      logIndex: 0n,
      transactionIndex: 1n,
      blockTime: new Date("2026-12-08T00:00:00Z"),
      eventName: "Transfer",
      eventSignature: "Transfer(address,address,uint256)",
      rawLog: { address: ADDRESS, topics: [HASH], data: "0x01" },
      decodedParameters: { amount: "9007199254740993" },
    };
    const [stored] = await tx.insert(contractEvents).values(event).returning();
    expect(stored).toMatchObject({
      blockNumber: event.blockNumber,
      transactionIndex: 1n,
      rawLog: event.rawLog,
      decodedParameters: event.decodedParameters,
      isInvalidated: false,
    });
    await rejectsConstraint(
      tx,
      (sp) => sp.insert(contractEvents).values(event),
      "contract_events_watcher_tx_log_block_key",
      "23505",
    );
    await rejectsConstraint(
      tx,
      (sp) => sp.insert(contractEvents).values({ ...event, blockHash: OTHER_HASH }),
      "contract_events_one_valid_log",
      "23505",
    );
    // The same chain/tx/log in a different Local environment must remain independent.
    await tx.insert(contractEvents).values({ ...event, watcherId: second.id });
    await tx
      .update(contractEvents)
      .set({ isInvalidated: true, invalidatedAt: sql`now()` })
      .where(eq(contractEvents.watcherId, first.id));
    await tx.insert(contractEvents).values({ ...event, blockHash: OTHER_HASH });
    const rows = await tx
      .select()
      .from(contractEvents)
      .where(eq(contractEvents.watcherId, first.id));
    expect(rows).toHaveLength(2);
    expect(rows.filter((row) => !row.isInvalidated)).toHaveLength(1);
    await rejectsConstraint(
      tx,
      (sp) => sp.insert(contractEvents).values({ ...event, logIndex: -1n }),
      "contract_events_log_index_check",
    );
    await rejectsConstraint(
      tx,
      (sp) => sp.update(contractEvents).set({ isInvalidated: true, invalidatedAt: null }),
      "contract_events_invalidation_check",
    );
  }));
