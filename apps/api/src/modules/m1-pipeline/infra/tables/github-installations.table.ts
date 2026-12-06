// T-13 pipeline.github_installations (ADR-018 rule 1, ADR-026 rule 11) + M1-private install state.
import type {
  ConnectionStatus,
  GithubRepoAccess,
  OrganizationId,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const pipeline = pgSchema("pipeline");

export const githubInstallations = pipeline.table(
  "github_installations",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Cross-schema FKs to platform.organizations and platform.users are in migration 0013 (DB-15, R3).
    organizationId: uuid().$type<OrganizationId>().notNull(),
    githubInstallationId: bigint({ mode: "bigint" }).notNull(),
    githubAccountLogin: text().notNull(),
    // ASSUMPTION: GithubRepoAccess codes 'all' / 'selected' are PROPOSED in Shared-Enums §21.
    repoAccess: text().$type<GithubRepoAccess>().notNull(),
    status: text().$type<ConnectionStatus>().notNull().default("connected"),
    connectedByUserId: uuid().$type<UserId>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    disconnectedAt: timestamp({ withTimezone: true }),
    unlinkedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    uniqueIndex("github_installations_github_installation_id_active_key")
      .on(table.githubInstallationId)
      .where(sql`${table.unlinkedAt} IS NULL`),
    check(
      "github_installations_repo_access_check",
      sql`${table.repoAccess} in ('all', 'selected')`,
    ),
    check(
      "github_installations_status_check",
      sql`${table.status} in ('connected', 'disconnected')`,
    ),
  ],
);

// ASSUMPTION: install OAuth state lives in an M1-private table (same pattern as
// github_setup_sessions in #95, scoped per user+session+org with 10 min expiry and single-use
// consumed_at). If moved to another store later, only InstallationRepository changes.
export const githubInstallStates = pipeline.table(
  "github_install_states",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    organizationId: uuid().$type<OrganizationId>().notNull(),
    userId: uuid().$type<UserId>().notNull(),
    sessionId: text().notNull(),
    stateHash: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    consumedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("github_install_states_state_hash_key").on(table.stateHash)],
);
