import type { ProjectId, RunId, StageName, StageStatus } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { pipelineRuns } from "./pipeline-runs.table.js";

const pipeline = pgSchema("pipeline");

export const pipelineStages = pipeline.table(
  "pipeline_stages",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    runId: uuid().$type<RunId>().notNull(),
    projectId: uuid().$type<ProjectId>().notNull(),
    name: text().$type<StageName>().notNull(),
    position: integer().notNull(),
    status: text().$type<StageStatus>().notNull().default("pending"),
    startedAt: timestamp({ withTimezone: true }),
    finishedAt: timestamp({ withTimezone: true }),
    durationMs: integer(),
    logStorageKey: text(),
    isLogTruncated: boolean().notNull().default(false),
    summary: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("pipeline_stages_run_id_name_key").on(table.runId, table.name),
    foreignKey({
      name: "pipeline_stages_project_id_run_id_fkey",
      columns: [table.projectId, table.runId],
      foreignColumns: [pipelineRuns.projectId, pipelineRuns.id],
    }).onDelete("restrict"),
    check(
      "pipeline_stages_name_position_check",
      sql`(${table.name}, ${table.position}) in
    (('checkout', 1), ('build', 2), ('test', 3), ('slither', 4), ('policy', 5), ('cleanup', 6))`,
    ),
    check(
      "pipeline_stages_status_check",
      sql`${table.status} in ('pending', 'running', 'passed', 'failed', 'skipped', 'cancelled')`,
    ),
  ],
);
