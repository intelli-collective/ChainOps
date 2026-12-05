// platform.users: one row per person, the target of every actor column (Shared-Tables T-01;
// ADR-019). Written by M5 only; other modules read users through M5's facade, never this table.
import { sql } from "drizzle-orm";
import { check, integer, pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";

const platform = pgSchema("platform");

export const users = platform.table(
  "users",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    fullName: text().notNull(),
    /** Stored normalized: trimmed and lower-cased before storage and compare (T-01). */
    email: text().notNull().unique("users_email_key"),
    /** argon2id PHC string (ADR-019 rule 4). M5-only: never in any interface. */
    passwordHash: text().notNull(),
    termsAcceptedAt: timestamp({ withTimezone: true }).notNull(),
    emailVerifiedAt: timestamp({ withTimezone: true }),
    /** Login backoff (ADR-019 rule 5.2). M5-only. */
    failedLoginCount: integer().notNull().default(0),
    /** Backoff lock, never permanent (ADR-019 rule 5.2). M5-only. */
    lockedUntil: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  () => [
    // PROPOSED (#97): the database refuses a non-normalized e-mail, so the unique key also holds
    // when a caller forgets to normalize. If e-mail normalization changes, change this check too.
    // Plain column names: a CHECK inside CREATE TABLE must not be schema-qualified.
    check("users_email_check", sql`email = lower(btrim(email))`),
    check("users_failed_login_count_check", sql`failed_login_count >= 0`),
  ],
);
