import type { BlockHash, TxHash, WatcherId } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { watchers } from "./watchers.table.js";

export const contractEvents = pgSchema("monitor").table(
  "contract_events",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    watcherId: uuid().$type<WatcherId>().notNull(),
    eventName: text(),
    eventSignature: text(),
    txHash: text().$type<TxHash>().notNull(),
    blockNumber: bigint({ mode: "bigint" }).notNull(),
    blockHash: text().$type<BlockHash>().notNull(),
    logIndex: bigint({ mode: "bigint" }).notNull(),
    transactionIndex: bigint({ mode: "bigint" }).notNull(),
    blockTime: timestamp({ withTimezone: true }).notNull(),
    rawLog: jsonb().$type<Readonly<Record<string, unknown>>>().notNull(),
    decodedParameters: jsonb().$type<Readonly<Record<string, unknown>>>(),
    isInvalidated: boolean().notNull().default(false),
    invalidatedAt: timestamp({ withTimezone: true }),
    indexedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "contract_events_watcher_id_fkey",
      columns: [table.watcherId],
      foreignColumns: [watchers.id],
    }).onDelete("restrict"),
    // ASSUMPTION: retain each block's evidence after a reorg. The partial key permits
    // re-inclusion in a new block, but only one valid occurrence per watcher/tx/log.
    // Watcher identity scopes this key to its environment and Registry deployment (DB-11).
    unique("contract_events_watcher_tx_log_block_key").on(
      table.watcherId,
      table.txHash,
      table.logIndex,
      table.blockHash,
    ),
    uniqueIndex("contract_events_one_valid_log")
      .on(table.watcherId, table.txHash, table.logIndex)
      .where(sql`not ${table.isInvalidated}`),
    index("contract_events_watcher_id_block_number_idx").on(
      table.watcherId,
      table.blockNumber.desc(),
    ),
    check("contract_events_tx_hash_check", sql`${table.txHash} ~ '^0x[0-9a-f]{64}$'`),
    check("contract_events_block_hash_check", sql`${table.blockHash} ~ '^0x[0-9a-f]{64}$'`),
    check("contract_events_block_number_check", sql`${table.blockNumber} >= 0`),
    check("contract_events_log_index_check", sql`${table.logIndex} >= 0`),
    check("contract_events_transaction_index_check", sql`${table.transactionIndex} >= 0`),
    check(
      "contract_events_invalidation_check",
      sql`${table.isInvalidated} = (${table.invalidatedAt} is not null)`,
    ),
  ],
);
