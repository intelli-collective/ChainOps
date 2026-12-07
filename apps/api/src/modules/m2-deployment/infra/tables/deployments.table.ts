// T-28 deploy.deployments (ADR-025 rules 2-6, 8; ADR-017 rule 4; DB-8, DB-9).
import type {
  Address,
  ArtifactId,
  DeploymentAttemptId,
  DeploymentFailureReason,
  DeploymentStage,
  DeploymentStatus,
  EnvironmentId,
  Network,
  ProjectId,
  RegistrySyncStatus,
  RunId,
  TxHash,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  integer,
  jsonb,
  numeric,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const deploy = pgSchema("deploy");

export const deployments = deploy.table(
  "deployments",
  {
    id: uuid()
      .$type<DeploymentAttemptId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Cross-schema FKs to platform.* and pipeline.* are appended in the migration SQL (DB-15, R3).
    projectId: uuid().$type<ProjectId>().notNull(),
    runId: uuid().$type<RunId>().notNull(),
    artifactId: uuid().$type<ArtifactId>().notNull(),
    artifactSha256: text().notNull(),
    environmentId: uuid().$type<EnvironmentId>().notNull(),
    network: text().$type<Network>().notNull(),
    chainId: bigint({ mode: "bigint" }).notNull(),
    walletId: uuid().notNull(),
    walletAddress: text().$type<Address>().notNull(),
    walletGeneration: integer().notNull(),
    contractName: text().notNull(),
    constructorArgs: jsonb().notNull(),
    valueWei: numeric({ precision: 78, scale: 0, mode: "bigint" }).notNull(),
    gasLimit: bigint({ mode: "bigint" }).notNull(),
    maxFeePerGasWei: numeric({ precision: 78, scale: 0, mode: "bigint" }).notNull(),
    maxPriorityFeePerGasWei: numeric({ precision: 78, scale: 0, mode: "bigint" }).notNull(),
    maxCostWei: numeric({ precision: 78, scale: 0, mode: "bigint" }).notNull(),
    requestedByUserId: uuid().$type<UserId>().notNull(),
    status: text().$type<DeploymentStatus>().notNull().default("pending"),
    stage: text().$type<DeploymentStage>(),
    failureReason: text().$type<DeploymentFailureReason>(),
    failureDetailCode: text(),
    errorMessage: text(),
    nonce: bigint({ mode: "bigint" }),
    rawSignedTx: text(),
    txHash: text().$type<TxHash>(),
    signedAt: timestamp({ withTimezone: true }),
    submittedAt: timestamp({ withTimezone: true }),
    confirmedAt: timestamp({ withTimezone: true }),
    failedAt: timestamp({ withTimezone: true }),
    unknownAt: timestamp({ withTimezone: true }),
    registrySyncStatus: text().$type<RegistrySyncStatus>(),
    registrySyncError: text(),
    correlationId: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("deployments_one_unresolved_per_wallet")
      .on(table.chainId, table.walletAddress)
      .where(sql`${table.status} in ('pending', 'unknown')`),
    check("deployments_artifact_sha256_check", sql`${table.artifactSha256} ~ '^[0-9a-f]{64}$'`),
    check("deployments_network_check", sql`${table.network} in ('local_hardhat', 'sepolia')`),
    check("deployments_wallet_address_check", sql`${table.walletAddress} ~ '^0x[0-9a-f]{40}$'`),
    check(
      "deployments_status_check",
      sql`${table.status} in ('pending', 'confirmed', 'failed', 'unknown')`,
    ),
    check(
      "deployments_stage_check",
      sql`(${table.status} = 'pending' AND ${table.stage} in ('queued', 'submitted', 'confirming')) OR (${table.status} <> 'pending' AND ${table.stage} is null)`,
    ),
    check(
      "deployments_failure_reason_check",
      sql`(${table.status} = 'failed' AND ${table.failureReason} in ('reverted', 'blocked_before_signing', 'signing_failed', 'dropped_or_replaced')) OR (${table.status} <> 'failed' AND ${table.failureReason} is null)`,
    ),
    check(
      "deployments_tx_hash_check",
      sql`${table.txHash} is null OR ${table.txHash} ~ '^0x[0-9a-f]{64}$'`,
    ),
    check(
      "deployments_registry_sync_status_check",
      sql`${table.registrySyncStatus} is null OR ${table.registrySyncStatus} in ('sync_pending', 'registered', 'sync_failed')`,
    ),
  ],
);
