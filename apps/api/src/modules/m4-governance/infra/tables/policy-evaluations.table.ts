// Shared-Tables T-25. Provider foreign keys and app grants are declared in the custom migration.
import {
  POLICY_DECISION_VALUES,
  POLICY_EVALUATION_TRIGGER_VALUES,
  type PolicyDecision,
  type PolicyEvaluationId,
  type PolicyEvaluationTrigger,
  type PolicyVersionId,
  type ProjectId,
  type RunId,
  type ScanId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { codeList } from "./code-list.js";
import { policyVersions } from "./policy-versions.table.js";
import { securityScans } from "./security-scans.table.js";

const governance = pgSchema("governance");

export const policyEvaluations = governance.table(
  "policy_evaluations",
  {
    id: uuid()
      .$type<PolicyEvaluationId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    runId: uuid().$type<RunId>().notNull(),
    projectId: uuid().$type<ProjectId>().notNull(),
    policyVersionId: uuid().$type<PolicyVersionId>().notNull(),
    scanId: uuid()
      .$type<ScanId>()
      .references(() => securityScans.id, { onDelete: "restrict" }),
    decision: text().$type<PolicyDecision>().notNull(),
    reasons: jsonb().$type<readonly string[]>().notNull(),
    trigger: text().$type<PolicyEvaluationTrigger>().notNull(),
    supersedesEvaluationId: uuid().$type<PolicyEvaluationId>(),
    evaluatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("policy_evaluations_project_id_run_id_id_key").on(
      table.projectId,
      table.runId,
      table.id,
    ),
    uniqueIndex("policy_evaluations_stage_run_id_key")
      .on(table.runId)
      .where(sql`${table.trigger} = 'stage'`),
    foreignKey({
      name: "policy_evaluations_project_id_policy_version_id_fkey",
      columns: [table.projectId, table.policyVersionId],
      foreignColumns: [policyVersions.projectId, policyVersions.id],
    }).onDelete("restrict"),
    // Scope the predecessor to this project and run. Chronology and acyclicity are evaluator rules.
    foreignKey({
      name: "policy_evaluations_project_run_supersedes_fkey",
      columns: [table.projectId, table.runId, table.supersedesEvaluationId],
      foreignColumns: [table.projectId, table.runId, table.id],
    }).onDelete("restrict"),
    check(
      "policy_evaluations_decision_check",
      sql`${table.decision} IN (${codeList(POLICY_DECISION_VALUES)})`,
    ),
    check(
      "policy_evaluations_trigger_check",
      sql`${table.trigger} IN (${codeList(POLICY_EVALUATION_TRIGGER_VALUES)})`,
    ),
    check(
      "policy_evaluations_reasons_check",
      sql`CASE WHEN jsonb_typeof(${table.reasons}) = 'array' THEN
        NOT jsonb_path_exists(${table.reasons}, 'strict $[*] ? (@.type() != "string")')
        ELSE false END`,
    ),
    check(
      "policy_evaluations_supersession_check",
      sql`(${table.trigger} = 'reevaluation') = (${table.supersedesEvaluationId} IS NOT NULL)
        AND ${table.id} IS DISTINCT FROM ${table.supersedesEvaluationId}`,
    ),
  ],
);
