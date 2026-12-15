// platform.invitation_tokens: M5-private (Shared-Tables "private tables"; ADR-019 rule 9.4).
// An invitation may have two live tokens: `link` (the copyable link, shown once to the inviter,
// ADR-027 rule 2.3) and `email` (made by the `m5.send-email` job, ADR-019 rule 7.2). Only the
// SHA-256 hash is stored, never the raw token (ADR-021). Accepting with either token accepts the
// invitation and voids both; revoking or resending voids them too.
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { invitations } from "./invitations.table.js";

const platform = pgSchema("platform");

export const invitationTokens = platform.table(
  "invitation_tokens",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    invitationId: uuid().notNull(),
    /** `link` or `email`. */
    kind: text().notNull(),
    /** SHA-256 of the raw token, hex (same format as session tokens, ADR-019 rule 1.1). */
    tokenHash: text().notNull(),
    /** Same as the invitation's `expires_at` when the token was made. */
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    /** Set when the token stops working (resend, revoke, replaced e-mail token, accept). */
    voidedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "invitation_tokens_invitation_id_fkey",
      columns: [table.invitationId],
      foreignColumns: [invitations.id],
    }).onDelete("restrict"),
    check("invitation_tokens_kind_check", sql`kind IN ('link', 'email')`),
    // Lookup by the hash a person presents (the accept ticket, P-05).
    uniqueIndex("invitation_tokens_token_hash_key").on(table.tokenHash),
    index("invitation_tokens_invitation_id_idx").on(table.invitationId),
  ],
);
