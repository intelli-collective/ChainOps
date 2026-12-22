// platform.password_reset_tokens: M5-private (Shared-Tables "private tables"; ADR-019 rule 6.1, T-03).
// Only the SHA-256 hash of the link token is stored, never the raw token (ADR-021). A token is
// single use; a newer token (new request or job retry) invalidates the older ones (ADR-019 rules 6.1, 7.2).
import { sql } from "drizzle-orm";
import { foreignKey, index, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const passwordResetTokens = platform.table(
  "password_reset_tokens",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    userId: uuid().notNull(),
    /** SHA-256 of the raw token, hex. */
    tokenHash: text().notNull().unique("password_reset_tokens_token_hash_key"),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** 30 minutes after the job made the token (PROPOSED in ADR-019 rule 6.1). */
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    usedAt: timestamp({ withTimezone: true }),
    invalidatedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    foreignKey({
      name: "password_reset_tokens_user_id_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    index("password_reset_tokens_user_id_idx").on(table.userId),
  ],
);
