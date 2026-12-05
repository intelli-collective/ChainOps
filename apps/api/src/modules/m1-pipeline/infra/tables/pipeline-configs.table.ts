// T-16 (ADR-026 rule 4). Saved versions are evidence and have no update path.
import type {
  PipelineConfigVersionId,
  ProjectId,
  RunnerNodeVersion,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { check, integer, pgSchema, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

const pipeline = pgSchema("pipeline");

export const pipelineConfigs = pipeline.table(
  "pipeline_configs",
  {
    id: uuid()
      .$type<PipelineConfigVersionId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    // Cross-schema foreign keys are in the custom migration (DB-15).
    projectId: uuid().$type<ProjectId>().notNull(),
    version: integer().notNull(),
    rootDirectory: text().notNull(),
    nodeVersion: text().$type<RunnerNodeVersion>().notNull().default("24"),
    installCommand: text().notNull(),
    buildCommand: text().notNull(),
    testCommand: text().notNull(),
    triggerBranch: text().$type<"main">().notNull().default("main"),
    createdByUserId: uuid().$type<UserId>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("pipeline_configs_project_id_version_key").on(table.projectId, table.version),
    check("pipeline_configs_node_version_check", sql`${table.nodeVersion} in ('22', '24', '26')`),
    check("pipeline_configs_trigger_branch_check", sql`${table.triggerBranch} = 'main'`),
  ],
);
