// T-21 pipeline.deployer_wallets (ADR-016 rules 1,4; ADR-025 rule 9).
import type { EnvironmentId, ProjectId } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { environments } from "./environments.table.js";
import {
  check,
  integer,
  pgSchema,
  text,
  timestamp,
  foreignKey,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const pipeline = pgSchema("pipeline");

export const deployerWallets = pipeline.table(
  "deployer_wallets",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    environmentId: uuid().$type<EnvironmentId>().notNull(),
    projectId: uuid().$type<ProjectId>().notNull(),
    address: text().notNull(),
    generation: integer().notNull(),
    keySource: text().notNull().default("generated"),
    privateKeyCiphertext: text(),
    status: text().notNull().default("active"),
    keyDestroyedAt: timestamp({ withTimezone: true }),
    balanceLowFlaggedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    replacedAt: timestamp({ withTimezone: true }),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("deployer_wallets_environment_generation_key").on(table.environmentId, table.generation),
    uniqueIndex("deployer_wallets_one_active_per_environment")
      .on(table.environmentId)
      .where(sql`${table.status} = 'active'`),
    foreignKey({
      name: "deployer_wallets_environment_id_fkey",
      columns: [table.environmentId],
      foreignColumns: [environments.id],
    }).onDelete("restrict"),
    check("deployer_wallets_status_check", sql`${table.status} in ('active', 'retired')`),
    check("deployer_wallets_key_source_check", sql`${table.keySource} in ('builtin', 'generated')`),
  ],
);
