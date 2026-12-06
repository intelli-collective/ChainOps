// M1-private tables for GitHub App credentials and first-run setup sessions (ADR-016 r6, OQ-16).
import { sql } from "drizzle-orm";
import { integer, pgSchema, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

const pipeline = pgSchema("pipeline");

export const githubAppCredentials = pipeline.table(
  "github_app_credentials",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Enforces at most one GitHub App per ChainOps install at the DB level (ADR-016 r6.1).
    singletonKey: text().notNull().default("default"),
    appId: integer().notNull(),
    appSlug: text().notNull(),
    clientId: text().notNull(),
    clientSecretEnc: text().notNull(),
    webhookSecretEnc: text().notNull(),
    privateKeyEnc: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("github_app_credentials_singleton_key_key").on(table.singletonKey)],
);

// ASSUMPTION: CHAINOPS_SETUP_TOKEN stays usable until an App exists (ADR-016 r6.1). Each
// /setup/start replaces the single session row on singleton_key with a fresh 1-hour state (ADR-016 r6.2).
export const githubSetupSessions = pipeline.table(
  "github_setup_sessions",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Enforces single-use of CHAINOPS_SETUP_TOKEN across /setup/start calls.
    singletonKey: text().notNull().default("default"),
    stateHash: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    consumedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("github_setup_sessions_singleton_key_key").on(table.singletonKey),
    unique("github_setup_sessions_state_hash_key").on(table.stateHash),
  ],
);
