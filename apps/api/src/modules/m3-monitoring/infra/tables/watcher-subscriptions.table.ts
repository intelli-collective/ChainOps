import { sql } from "drizzle-orm";
import { boolean, foreignKey, pgSchema, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import type { WatcherId } from "@chainops/contracts";
import { watchers } from "./watchers.table.js";

export const watcherSubscriptions = pgSchema("monitor").table(
  "watcher_subscriptions",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    watcherId: uuid().$type<WatcherId>().notNull(),
    eventSignature: text().notNull(),
    enabled: boolean().notNull().default(true),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("watcher_subscriptions_watcher_id_event_signature_key").on(
      table.watcherId,
      table.eventSignature,
    ),
    foreignKey({
      name: "watcher_subscriptions_watcher_id_fkey",
      columns: [table.watcherId],
      foreignColumns: [watchers.id],
    }).onDelete("restrict"),
  ],
);
