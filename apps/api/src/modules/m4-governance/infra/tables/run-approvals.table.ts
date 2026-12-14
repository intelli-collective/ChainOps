import {
  APPROVAL_DECISION_VALUES,
  APPROVAL_SOURCE_VALUES,
  type ApprovalDecision,
  type ApprovalRecordId,
  type ApprovalSource,
  type PolicyVersionId,
  type ProjectId,
  type RunId,
  type UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { codeList } from "./code-list.js";
import { nonblankText } from "./nonblank-text.js";
import { policyVersions } from "./policy-versions.table.js";
import { runGovernance } from "./run-governance.table.js";

// T-27. The API and worker role may read and append decisions.
export const runApprovals = pgSchema("governance").table(
  "run_approvals",
  {
    id: uuid()
      .$type<ApprovalRecordId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    runId: uuid().$type<RunId>().notNull(),
    projectId: uuid().$type<ProjectId>().notNull(),
    decision: text().$type<ApprovalDecision>().notNull(),
    source: text().$type<ApprovalSource>().notNull(),
    reviewerUserId: uuid().$type<UserId>(),
    isSelfApproval: boolean().notNull(),
    note: text(),
    reason: text(),
    policyVersionId: uuid().$type<PolicyVersionId>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("run_approvals_project_run_idx").on(table.projectId, table.runId),
    uniqueIndex("run_approvals_human_run_key")
      .on(table.runId)
      .where(sql`${table.source} = 'human'`),
    uniqueIndex("run_approvals_system_run_key")
      .on(table.runId)
      .where(sql`${table.source} = 'system'`),
    foreignKey({
      name: "run_approvals_governance_fkey",
      columns: [table.projectId, table.runId],
      foreignColumns: [runGovernance.projectId, runGovernance.runId],
    }).onDelete("restrict"),
    foreignKey({
      name: "run_approvals_policy_version_fkey",
      columns: [table.projectId, table.policyVersionId],
      foreignColumns: [policyVersions.projectId, policyVersions.id],
    }).onDelete("restrict"),
    check(
      "run_approvals_decision_check",
      sql`${table.decision} IN (${codeList(APPROVAL_DECISION_VALUES)})`,
    ),
    check(
      "run_approvals_source_check",
      sql`${table.source} IN (${codeList(APPROVAL_SOURCE_VALUES)})`,
    ),
    check(
      "run_approvals_reviewer_check",
      sql`
      (${table.source} = 'system') = (${table.reviewerUserId} IS NULL)
      AND (${table.source} <> 'system' OR (${table.decision} = 'approved' AND NOT ${table.isSelfApproval}))
    `,
    ),
    check(
      "run_approvals_reason_check",
      sql`
      ${table.decision} <> 'rejected' OR (${table.reason} IS NOT NULL AND ${nonblankText(table.reason)})
    `,
    ),
  ],
);
