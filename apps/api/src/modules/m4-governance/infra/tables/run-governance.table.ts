import {
  APPROVAL_SOURCE_VALUES,
  APPROVAL_STATUS_VALUES,
  type ApprovalSource,
  type ApprovalStatus,
  type PolicyEvaluationId,
  type ProjectId,
  type RunId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { codeList } from "./code-list.js";
import { policyEvaluations } from "./policy-evaluations.table.js";

// T-26. Cross-module foreign keys and app grants are installed by the custom migration.
export const runGovernance = pgSchema("governance").table(
  "run_governance",
  {
    runId: uuid().$type<RunId>().primaryKey(),
    projectId: uuid().$type<ProjectId>().notNull(),
    approvalStatus: text().$type<ApprovalStatus>().notNull(),
    approvalSource: text().$type<ApprovalSource>(),
    currentPolicyEvaluationId: uuid().$type<PolicyEvaluationId>().notNull(),
    closedByReevaluationAt: timestamp({ withTimezone: true }),
    closedByEvaluationId: uuid().$type<PolicyEvaluationId>(),
    decidedAt: timestamp({ withTimezone: true }),
    rowVersion: integer().notNull().default(1),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("run_governance_project_run_key").on(table.projectId, table.runId),
    foreignKey({
      name: "run_governance_current_evaluation_fkey",
      columns: [table.projectId, table.runId, table.currentPolicyEvaluationId],
      foreignColumns: [policyEvaluations.projectId, policyEvaluations.runId, policyEvaluations.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "run_governance_closing_evaluation_fkey",
      columns: [table.projectId, table.runId, table.closedByEvaluationId],
      foreignColumns: [policyEvaluations.projectId, policyEvaluations.runId, policyEvaluations.id],
    }).onDelete("restrict"),
    check(
      "run_governance_status_check",
      sql`${table.approvalStatus} IN (${codeList(APPROVAL_STATUS_VALUES)})`,
    ),
    check(
      "run_governance_source_check",
      sql`${table.approvalSource} IN (${codeList(APPROVAL_SOURCE_VALUES)})`,
    ),
    check(
      "run_governance_decision_check",
      sql`
      (${table.approvalStatus} = 'pending_approval') = (${table.approvalSource} IS NULL)
      AND (${table.approvalStatus} = 'pending_approval') = (${table.decidedAt} IS NULL)
      AND (${table.approvalStatus} <> 'rejected' OR ${table.approvalSource} = 'human')
    `,
    ),
    // D1 representation accepted by M4 for review. Lead reconciliation is tracked in the handoff.
    check(
      "run_governance_closure_check",
      sql`
      (${table.closedByReevaluationAt} IS NULL) = (${table.closedByEvaluationId} IS NULL)
      AND (${table.closedByEvaluationId} IS NULL OR (
        ${table.approvalStatus} = 'pending_approval'
        AND ${table.closedByEvaluationId} = ${table.currentPolicyEvaluationId}
      ))
    `,
    ),
    check("run_governance_row_version_check", sql`${table.rowVersion} > 0`),
  ],
);
