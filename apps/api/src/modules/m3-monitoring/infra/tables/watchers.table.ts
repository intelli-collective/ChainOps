// T-31: M3 owns watcher identity, lifecycle and checkpoints (ADR-023).
import type {
  Address,
  BlockHash,
  EnvironmentId,
  ProjectId,
  RegistryEntryId,
  UserId,
  WatcherId,
  WatcherPauseReason,
  WatcherState,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const monitor = pgSchema("monitor");

export const watchers = monitor.table(
  "watchers",
  {
    id: uuid()
      .$type<WatcherId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Cross-module FKs belong to the custom migration, never table imports (DB-15).
    projectId: uuid().$type<ProjectId>().notNull(),
    registryEntryId: uuid().$type<RegistryEntryId>().notNull(),
    environmentId: uuid().$type<EnvironmentId>().notNull(),
    chainId: bigint({ mode: "bigint" }).notNull(),
    contractAddress: text().$type<Address>().notNull(),
    state: text().$type<WatcherState>().notNull().default("starting"),
    pauseReason: text().$type<WatcherPauseReason>(),
    startBlock: bigint({ mode: "bigint" }).notNull(),
    lastIndexedBlock: bigint({ mode: "bigint" }),
    lastIndexedBlockHash: text().$type<BlockHash>(),
    checkpointSavedAt: timestamp({ withTimezone: true }),
    confirmations: integer().notNull(),
    pollIntervalMs: integer().notNull(),
    lagThresholdBlocks: integer().notNull(),
    lastErrorCode: text(),
    stateChangedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    createdByUserId: uuid().$type<UserId>(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    // LATER-M3-020: stop and hide, never delete (DB-22, DB-24); named columns, not a generic flag.
    removedAt: timestamp({ withTimezone: true }),
    removedByUserId: uuid().$type<UserId>(),
  },
  (table) => [
    unique("watchers_registry_entry_id_key").on(table.registryEntryId),
    index("watchers_project_id_state_idx").on(table.projectId, table.state),
    check(
      "watchers_state_check",
      sql`${table.state} in ('starting', 'active', 'lagging', 'paused', 'disconnected', 'error')`,
    ),
    check(
      "watchers_pause_reason_check",
      sql`${table.pauseReason} in ('user', 'project_archived', 'superseded', 'local_network_reset')`,
    ),
    check(
      "watchers_paused_reason_check",
      sql`(${table.state} = 'paused') = (${table.pauseReason} is not null)`,
    ),
    check("watchers_contract_address_check", sql`${table.contractAddress} ~ '^0x[0-9a-f]{40}$'`),
    check("watchers_chain_id_check", sql`${table.chainId} > 0`),
    check("watchers_start_block_check", sql`${table.startBlock} >= 0`),
    check("watchers_last_indexed_block_check", sql`${table.lastIndexedBlock} >= 0`),
    check(
      "watchers_checkpoint_check",
      sql`(${table.lastIndexedBlock} is null and ${table.lastIndexedBlockHash} is null and ${table.checkpointSavedAt} is null) or (${table.lastIndexedBlock} is not null and ${table.lastIndexedBlockHash} is not null and ${table.checkpointSavedAt} is not null)`,
    ),
    check(
      "watchers_last_indexed_block_hash_check",
      sql`${table.lastIndexedBlockHash} ~ '^0x[0-9a-f]{64}$'`,
    ),
    check("watchers_confirmations_check", sql`${table.confirmations} >= 1`),
    check("watchers_poll_interval_ms_check", sql`${table.pollIntervalMs} > 0`),
    check("watchers_lag_threshold_blocks_check", sql`${table.lagThresholdBlocks} > 0`),
    check(
      "watchers_removed_check",
      sql`(${table.removedAt} is null) = (${table.removedByUserId} is null)`,
    ),
  ],
);
