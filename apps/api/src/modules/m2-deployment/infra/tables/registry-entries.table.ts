// T-30 deploy.registry_entries (ADR-025 rules 5-7, BR-012, DB-8, DB-9).
import type {
  Address,
  ArtifactId,
  BlockHash,
  DeploymentAttemptId,
  EnvironmentId,
  Network,
  ProjectId,
  RegistryEntryId,
  RegistryStatus,
  RunId,
  TxHash,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  check,
  foreignKey,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { deployments } from "./deployments.table.js";

const deploy = pgSchema("deploy");

export const registryEntries = deploy.table(
  "registry_entries",
  {
    id: uuid()
      .$type<RegistryEntryId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Cross-schema FKs to platform.projects and pipeline.* are appended in the migration SQL (DB-15, R3).
    projectId: uuid().$type<ProjectId>().notNull(),
    deploymentId: uuid().$type<DeploymentAttemptId>().notNull(),
    runId: uuid().$type<RunId>().notNull(),
    artifactId: uuid().$type<ArtifactId>().notNull(),
    environmentId: uuid().$type<EnvironmentId>().notNull(),
    network: text().$type<Network>().notNull(),
    chainId: bigint({ mode: "bigint" }).notNull(),
    contractName: text().notNull(),
    version: integer().notNull(),
    address: text().$type<Address>().notNull(),
    txHash: text().$type<TxHash>().notNull(),
    deployBlockNumber: bigint({ mode: "bigint" }).notNull(),
    deployBlockHash: text().$type<BlockHash>().notNull(),
    status: text().$type<RegistryStatus>().notNull().default("active"),
    supersededByEntryId: uuid()
      .$type<RegistryEntryId>()
      .references((): AnyPgColumn => registryEntries.id, { onDelete: "restrict" }),
    supersededAt: timestamp({ withTimezone: true }),
    resetDetectedAt: timestamp({ withTimezone: true }),
    registeredAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("registry_entries_deployment_id_key").on(table.deploymentId),
    unique("registry_entries_family_version_key").on(
      table.projectId,
      table.environmentId,
      table.contractName,
      table.version,
    ),
    uniqueIndex("registry_entries_one_active_per_family")
      .on(table.projectId, table.environmentId, table.contractName)
      .where(sql`${table.status} = 'active'`),
    foreignKey({
      name: "registry_entries_deployment_id_fkey",
      columns: [table.deploymentId],
      foreignColumns: [deployments.id],
    }).onDelete("restrict"),
    check("registry_entries_network_check", sql`${table.network} in ('local_hardhat', 'sepolia')`),
    check("registry_entries_version_check", sql`${table.version} >= 1`),
    check("registry_entries_address_check", sql`${table.address} ~ '^0x[0-9a-f]{40}$'`),
    check("registry_entries_tx_hash_check", sql`${table.txHash} ~ '^0x[0-9a-f]{64}$'`),
    check(
      "registry_entries_deploy_block_hash_check",
      sql`${table.deployBlockHash} ~ '^0x[0-9a-f]{64}$'`,
    ),
    check(
      "registry_entries_status_check",
      sql`${table.status} in ('active', 'superseded', 'local_network_reset')`,
    ),
  ],
);
