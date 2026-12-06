import type {
  RepositoryId,
  RunId,
  WebhookDeliveryId,
  WebhookDeliveryResult,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { check, integer, pgSchema, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { pipelineRuns } from "./pipeline-runs.table.js";
import { repositories } from "./repositories.table.js";

const pipeline = pgSchema("pipeline");

type StoredDeliveryResult = Exclude<WebhookDeliveryResult, "duplicate_ignored">;

// T-15 and ADR-018 r3 store delivery metadata and the verified replay key.
export const webhookDeliveries = pipeline.table(
  "webhook_deliveries",
  {
    id: uuid()
      .$type<WebhookDeliveryId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    deliveryId: text(),
    claimedDeliveryId: text(),
    event: text().notNull(),
    repositoryId: uuid()
      .$type<RepositoryId>()
      .references(() => repositories.id, { onDelete: "restrict" }),
    branch: text(),
    commitSha: text(),
    result: text().$type<StoredDeliveryResult>().notNull(),
    duplicateCount: integer().notNull().default(0),
    lastDuplicateAt: timestamp({ withTimezone: true }),
    runId: uuid()
      .$type<RunId>()
      .references(() => pipelineRuns.id, { onDelete: "restrict" }),
    receivedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // PostgreSQL's unique constraint allows multiple NULLs for invalid-signature rows.
    unique("webhook_deliveries_delivery_id_key").on(table.deliveryId),
    check(
      "webhook_deliveries_result_check",
      sql`${table.result} in
      ('accepted', 'not_trigger_branch', 'not_trigger_event', 'unknown_repository',
        'project_archived', 'project_deleted', 'runs_disabled', 'quota_exceeded', 'invalid_signature')`,
    ),
    check(
      "webhook_deliveries_verified_id_check",
      sql`(${table.result} = 'invalid_signature') = (${table.deliveryId} is null)`,
    ),
    check(
      "webhook_deliveries_claimed_id_check",
      sql`${table.claimedDeliveryId} is null OR
      (${table.result} = 'invalid_signature' AND ${table.claimedDeliveryId} ~ '^[0-9a-f-]{1,64}$')`,
    ),
    check(
      "webhook_deliveries_invalid_metadata_check",
      sql`${table.result} <> 'invalid_signature' OR
      (${table.event} ~ '^[a-z_]{1,50}$' AND ${table.repositoryId} is null AND
       ${table.branch} is null AND ${table.commitSha} is null AND ${table.runId} is null)`,
    ),
    check("webhook_deliveries_commit_sha_check", sql`${table.commitSha} ~ '^[0-9a-f]{40}$'`),
    check("webhook_deliveries_duplicate_count_check", sql`${table.duplicateCount} >= 0`),
  ],
);
