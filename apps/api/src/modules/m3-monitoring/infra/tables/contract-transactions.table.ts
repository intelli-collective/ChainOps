// ADR-023 rule 6: direct transactions to a watched contract, for watchers with an enabled
// Transaction rule. M3-owned; never M2's deploy.transactions (rule 6.3).
import type { Address, BlockHash, ReceiptStatus, TxHash, WatcherId } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  numeric,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { watchers } from "./watchers.table.js";

export const contractTransactions = pgSchema("monitor").table(
  "contract_transactions",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    watcherId: uuid().$type<WatcherId>().notNull(),
    txHash: text().$type<TxHash>().notNull(),
    blockNumber: bigint({ mode: "bigint" }).notNull(),
    blockHash: text().$type<BlockHash>().notNull(),
    blockTime: timestamp({ withTimezone: true }).notNull(),
    fromAddress: text().$type<Address>().notNull(),
    // ADR-023 r6.2: direct transactions only; `to` is always the watched contract.
    valueWei: numeric({ precision: 78, scale: 0, mode: "bigint" }).notNull(),
    // ADR-023 r6.4: decoded with the contract ABI; null when the input has no matching selector.
    functionSelector: text(),
    functionName: text(),
    status: text().$type<ReceiptStatus>().notNull(),
    // Evidence table, kept for parity with contract_events (ADR-023 r5.4); reorg invalidation
    // of transaction evidence is not wired in this phase (always false for now).
    isInvalidated: boolean().notNull().default(false),
    invalidatedAt: timestamp({ withTimezone: true }),
    indexedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "contract_transactions_watcher_id_fkey",
      columns: [table.watcherId],
      foreignColumns: [watchers.id],
    }).onDelete("restrict"),
    unique("contract_transactions_watcher_tx_block_key").on(
      table.watcherId,
      table.txHash,
      table.blockHash,
    ),
    uniqueIndex("contract_transactions_one_valid_tx")
      .on(table.watcherId, table.txHash)
      .where(sql`not ${table.isInvalidated}`),
    index("contract_transactions_watcher_id_block_number_idx").on(
      table.watcherId,
      table.blockNumber.desc(),
    ),
    index("contract_transactions_watcher_status_block_time_idx").on(
      table.watcherId,
      table.status,
      table.blockTime,
    ),
    check("contract_transactions_tx_hash_check", sql`${table.txHash} ~ '^0x[0-9a-f]{64}$'`),
    check("contract_transactions_block_hash_check", sql`${table.blockHash} ~ '^0x[0-9a-f]{64}$'`),
    check("contract_transactions_block_number_check", sql`${table.blockNumber} >= 0`),
    check(
      "contract_transactions_from_address_check",
      sql`${table.fromAddress} ~ '^0x[0-9a-f]{40}$'`,
    ),
    check("contract_transactions_value_wei_check", sql`${table.valueWei} >= 0`),
    check("contract_transactions_status_check", sql`${table.status} in ('success', 'reverted')`),
    check(
      "contract_transactions_invalidation_check",
      sql`${table.isInvalidated} = (${table.invalidatedAt} is not null)`,
    ),
  ],
);
