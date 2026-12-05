// platform.idempotency_keys: one row per (signed-in user, Idempotency-Key) (Shared-Tables T-12,
// ADR-007 rule 12). Written and read only by M5's idempotency interceptor; modules never touch it.
// Rows live 24 hours; the cleanup job (`m5.cleanup-idempotency-keys`, T-M5-042) deletes them.
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { IdempotencyState } from "@chainops/contracts";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const idempotencyKeys = platform.table(
  "idempotency_keys",
  {
    actorUserId: uuid().notNull(),
    /** Client UUID from the `Idempotency-Key` header, lower case. */
    key: text().notNull(),
    /** SHA-256 (hex) of method + path + body. */
    requestFingerprint: text().notNull(),
    method: text().notNull(),
    path: text().notNull(),
    /** IdempotencyState code (Shared-Enums §7, SM-20). */
    state: text().$type<IdempotencyState>().notNull(),
    responseStatus: integer(),
    /** Size-capped by the interceptor; never holds secrets (secrets are write-only, ADR-007). */
    responseBody: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** created_at + 24 h. */
    expiresAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ name: "idempotency_keys_pkey", columns: [table.actorUserId, table.key] }),
    foreignKey({
      name: "idempotency_keys_actor_user_id_fkey",
      columns: [table.actorUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    check("idempotency_keys_state_check", sql`state IN ('in_progress', 'completed')`),
    // The cleanup job deletes by expiry (T-M5-042).
    index("idempotency_keys_expires_at_idx").on(table.expiresAt),
  ],
);
