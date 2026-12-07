// T-29 deploy.transactions (ADR-017 rule 4.5, DB-8, DB-9).
import type {
  Address,
  BlockHash,
  DeploymentAttemptId,
  EnvironmentId,
  ProjectId,
  ReceiptStatus,
  TxHash,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  foreignKey,
  jsonb,
  numeric,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { deployments } from "./deployments.table.js";

const deploy = pgSchema("deploy");

export const transactions = deploy.table(
  "transactions",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    deploymentId: uuid().$type<DeploymentAttemptId>().notNull(),
    // Cross-schema FKs to platform.projects and pipeline.environments are appended in the migration SQL (DB-15, R3).
    projectId: uuid().$type<ProjectId>().notNull(),
    environmentId: uuid().$type<EnvironmentId>().notNull(),
    chainId: bigint({ mode: "bigint" }).notNull(),
    txHash: text().$type<TxHash>().notNull(),
    signerAddress: text().$type<Address>().notNull(),
    nonce: bigint({ mode: "bigint" }).notNull(),
    blockNumber: bigint({ mode: "bigint" }),
    blockHash: text().$type<BlockHash>(),
    confirmations: bigint({ mode: "bigint" }),
    receiptStatus: text().$type<ReceiptStatus>(),
    gasUsed: bigint({ mode: "bigint" }),
    effectiveGasPriceWei: numeric({ precision: 78, scale: 0, mode: "bigint" }),
    feeWei: numeric({ precision: 78, scale: 0, mode: "bigint" }),
    receipt: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    receiptAt: timestamp({ withTimezone: true }),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("transactions_deployment_id_key").on(table.deploymentId),
    unique("transactions_environment_id_tx_hash_key").on(table.environmentId, table.txHash),
    foreignKey({
      name: "transactions_deployment_id_fkey",
      columns: [table.deploymentId],
      foreignColumns: [deployments.id],
    }).onDelete("restrict"),
    check("transactions_tx_hash_check", sql`${table.txHash} ~ '^0x[0-9a-f]{64}$'`),
    check("transactions_signer_address_check", sql`${table.signerAddress} ~ '^0x[0-9a-f]{40}$'`),
    check(
      "transactions_block_hash_check",
      sql`${table.blockHash} is null OR ${table.blockHash} ~ '^0x[0-9a-f]{64}$'`,
    ),
    check(
      "transactions_receipt_status_check",
      sql`${table.receiptStatus} is null OR ${table.receiptStatus} in ('success', 'reverted')`,
    ),
  ],
);
