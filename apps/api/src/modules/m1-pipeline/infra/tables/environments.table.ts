// T-20 pipeline.environments (ADR-016 rule 5, ADR-026 rule 11, BR-008).
import type {
  EnvironmentConnectionStatus,
  EnvironmentId,
  Network,
  ProjectId,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const pipeline = pgSchema("pipeline");

export const environments = pipeline.table(
  "environments",
  {
    id: uuid()
      .$type<EnvironmentId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Cross-schema FKs to platform.projects and platform.users are in migration 0017 (DB-15, R3).
    projectId: uuid().$type<ProjectId>().notNull(),
    name: text().notNull(),
    network: text().$type<Network>().notNull(),
    chainId: bigint({ mode: "bigint" }).notNull(),
    rpcUrlCiphertext: text(),
    explorerUrl: text(),
    confirmations: integer().notNull(),
    deployRuleSummary: text().notNull(),
    isWatcherAutoStart: boolean().notNull().default(true),
    connectionStatus: text().$type<EnvironmentConnectionStatus>().notNull().default("not_checked"),
    connectionCheckedAt: timestamp({ withTimezone: true }),
    createdByUserId: uuid().$type<UserId>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("environments_project_id_name_key").on(table.projectId, table.name),
    check(
      "environments_network_chain_id_check",
      sql`((${table.network} = 'local_hardhat' AND ${table.chainId} = 31337) OR (${table.network} = 'sepolia' AND ${table.chainId} = 11155111))`,
    ),
    check(
      "environments_connection_status_check",
      sql`${table.connectionStatus} in ('not_checked', 'reachable', 'unreachable', 'wrong_chain')`,
    ),
  ],
);
