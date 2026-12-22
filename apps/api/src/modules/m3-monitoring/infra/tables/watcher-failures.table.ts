// M3-private incident tracking (SM-11, D-STATE-006): separate from watcher state (SM-10).
import type { WatcherFailureId, WatcherFailureStatus, WatcherId } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  foreignKey,
  index,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { watchers } from "./watchers.table.js";

const monitor = pgSchema("monitor");

export const watcherFailures = monitor.table(
  "watcher_failures",
  {
    id: uuid()
      .$type<WatcherFailureId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    projectId: uuid().notNull(),
    watcherId: uuid().$type<WatcherId>().notNull(),
    // Open backlog (Shared-Enums-and-States #47): the watcher's own error code, e.g. M1_RPC_ERROR.
    type: text().notNull(),
    status: text().$type<WatcherFailureStatus>().notNull().default("error"),
    retryCount: bigint({ mode: "bigint" })
      .notNull()
      .default(sql`0`),
    firstFailedAt: timestamp({ withTimezone: true }).notNull(),
    lastFailedAt: timestamp({ withTimezone: true }).notNull(),
    nextRetryAt: timestamp({ withTimezone: true }),
    recoveredAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({ columns: [table.watcherId], foreignColumns: [watchers.id] }).onDelete("restrict"),
    uniqueIndex("watcher_failures_one_open_per_type")
      .on(table.watcherId, table.type)
      .where(sql`${table.status} in ('error','retrying')`),
    index("watcher_failures_project_last_failed_idx").on(
      table.projectId,
      table.lastFailedAt.desc(),
      table.id.desc(),
    ),
    check(
      "watcher_failures_status_check",
      sql`${table.status} in ('error', 'retrying', 'recovered')`,
    ),
    check("watcher_failures_retry_count_check", sql`${table.retryCount} >= 0`),
    check(
      "watcher_failures_last_failed_check",
      sql`${table.lastFailedAt} >= ${table.firstFailedAt}`,
    ),
    check(
      "watcher_failures_recovered_check",
      sql`(${table.status} = 'recovered') = (${table.recoveredAt} is not null)`,
    ),
  ],
);
export type WatcherFailureRow = typeof watcherFailures.$inferSelect;
export type WatcherFailureInsert = typeof watcherFailures.$inferInsert;
