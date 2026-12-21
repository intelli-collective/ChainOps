// platform.email_verification_tokens: M5-private (Shared-Tables "private tables"; ADR-019 rule 9.3).
// Only the SHA-256 hash of the link token is stored, never the raw token (ADR-021). A token is
// single use; a newer token (resend or job retry) invalidates the older ones (ADR-019 rule 7.2).
import { sql } from "drizzle-orm";
import { foreignKey, index, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const emailVerificationTokens = platform.table(
  "email_verification_tokens",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    userId: uuid().notNull(),
    /** SHA-256 of the raw token, hex. */
    tokenHash: text().notNull().unique("email_verification_tokens_token_hash_key"),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** 24 hours after the job made the token (PROPOSED in ADR-019 rule 9.3). */
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    usedAt: timestamp({ withTimezone: true }),
    invalidatedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    foreignKey({
      name: "email_verification_tokens_user_id_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    index("email_verification_tokens_user_id_idx").on(table.userId),
  ],
);
