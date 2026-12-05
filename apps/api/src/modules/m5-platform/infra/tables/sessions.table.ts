// platform.sessions: server-side sessions (Shared-Tables T-02; ADR-019 rule 1). M5-only: other
// modules get the signed-in user from the request context, never from this table.
// Roles are never stored here (ADR-019 rule 1.4). Rows are deleted on sign-out, expiry and
// password reset or change.
import { sql } from "drizzle-orm";
import { foreignKey, index, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const sessions = platform.table(
  "sessions",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    /** SHA-256 of the 32-byte cookie token; the token itself is never stored. */
    tokenHash: text().notNull().unique("sessions_token_hash_key"),
    userId: uuid().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Written at most every 10 minutes (T-02). */
    lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** 7 days after last seen. */
    idleExpiresAt: timestamp({ withTimezone: true }).notNull(),
    /** 30 days after creation. */
    absoluteExpiresAt: timestamp({ withTimezone: true }).notNull(),
    userAgentSummary: text(),
    createdIp: text(),
  },
  (table) => [
    foreignKey({
      name: "sessions_user_id_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    // Sign-out everywhere, password reset and password change delete a user's sessions by user_id.
    index("sessions_user_id_idx").on(table.userId),
  ],
);
