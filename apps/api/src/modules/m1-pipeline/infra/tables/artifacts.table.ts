import type { ArtifactId, ArtifactKind, ProjectId, RunId } from "@chainops/contracts";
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
import { pipelineRuns } from "./pipeline-runs.table.js";

const pipeline = pgSchema("pipeline");

export const artifacts = pipeline.table(
  "artifacts",
  {
    id: uuid()
      .$type<ArtifactId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    runId: uuid().$type<RunId>().notNull(),
    projectId: uuid().$type<ProjectId>().notNull(),
    contractName: text().notNull(),
    sourceFile: text().notNull(),
    kind: text().$type<ArtifactKind>().notNull(),
    storageKey: text().notNull(),
    sha256: text().notNull(),
    sizeBytes: integer().notNull(),
    compilerVersion: text().notNull(),
    compilerSettings: jsonb().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("artifacts_run_id_source_file_contract_name_key").on(
      table.runId,
      table.sourceFile,
      table.contractName,
    ),
    foreignKey({
      name: "artifacts_project_id_run_id_fkey",
      columns: [table.projectId, table.runId],
      foreignColumns: [pipelineRuns.projectId, pipelineRuns.id],
    }).onDelete("restrict"),
    check("artifacts_kind_check", sql`${table.kind} in ('deployable', 'test_only')`),
    check("artifacts_sha256_check", sql`${table.sha256} ~ '^[0-9a-f]{64}$'`),
  ],
);
