import type {
  CorrelationId,
  PipelineConfigVersionId,
  ProjectId,
  RunId,
  RunOutcome,
  RunStatus,
  RunTrigger,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { pipelineConfigs } from "./pipeline-configs.table.js";

const pipeline = pgSchema("pipeline");

export const pipelineRuns = pipeline.table(
  "pipeline_runs",
  {
    id: uuid()
      .$type<RunId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    projectId: uuid().$type<ProjectId>().notNull(),
    runNumber: integer().notNull(),
    trigger: text().$type<RunTrigger>().notNull(),
    rerunOfRunId: uuid().$type<RunId>(),
    triggeredByUserId: uuid().$type<UserId>(),
    githubPusherLogin: text(),
    commitSha: text(),
    branch: text().notNull(),
    configVersionId: uuid()
      .$type<PipelineConfigVersionId>()
      .notNull()
      .references(() => pipelineConfigs.id, { onDelete: "restrict" }),
    status: text().$type<RunStatus>().notNull().default("queued"),
    outcome: text().$type<RunOutcome>(),
    outcomeReason: text(),
    testsPassed: integer(),
    testsFailed: integer(),
    toolVersions: jsonb(),
    buildVariableNames: text()
      .array()
      .notNull()
      .default(sql`ARRAY[]::text[]`),
    correlationId: text().$type<CorrelationId>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp({ withTimezone: true }),
    outcomeAt: timestamp({ withTimezone: true }),
    finishedAt: timestamp({ withTimezone: true }),
    cancelRequestedByUserId: uuid().$type<UserId>(),
    cancelRequestedAt: timestamp({ withTimezone: true }),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("pipeline_runs_project_id_run_number_key").on(table.projectId, table.runNumber),
    unique("pipeline_runs_project_id_id_key").on(table.projectId, table.id),
    foreignKey({
      name: "pipeline_runs_project_id_rerun_of_run_id_fkey",
      columns: [table.projectId, table.rerunOfRunId],
      foreignColumns: [table.projectId, table.id],
    }).onDelete("restrict"),
    check("pipeline_runs_run_number_check", sql`${table.runNumber} > 0`),
    check("pipeline_runs_trigger_check", sql`${table.trigger} in ('push', 'manual', 'rerun')`),
    check("pipeline_runs_commit_sha_check", sql`${table.commitSha} ~ '^[0-9a-f]{40}$'`),
    check("pipeline_runs_status_check", sql`${table.status} in ('queued', 'running', 'finished')`),
    check(
      "pipeline_runs_outcome_check",
      sql`${table.outcome} in ('passed', 'policy_blocked', 'compile_failed', 'test_failed', 'cancelled', 'execution_error')`,
    ),
    check(
      "pipeline_runs_status_outcome_check",
      sql`(${table.status} <> 'queued' OR ${table.outcome} IS NULL) AND (${table.status} <> 'finished' OR ${table.outcome} IS NOT NULL)`,
    ),
  ],
);
