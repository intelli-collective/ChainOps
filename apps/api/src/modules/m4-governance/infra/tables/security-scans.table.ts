// Shared-Tables T-22. Cross-module foreign keys and evidence protection are in custom SQL.
import {
  SCAN_FAILURE_REASON_VALUES,
  SCAN_STATUS_VALUES,
  SCAN_TOOL_VALUES,
  type CommitSha,
  type ProjectId,
  type RunId,
  type ScanFailureReason,
  type ScanId,
  type ScanStatus,
  type ScanTool,
  type m4,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { check, index, jsonb, pgSchema, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { codeList } from "./code-list.js";
import { nonblankText } from "./nonblank-text.js";

const governance = pgSchema("governance");
const zeroFindingCounts: m4.FindingCounts = {
  high: 0,
  medium: 0,
  low: 0,
  informational: 0,
  optimization: 0,
};
const findingCountKeys = sql`ARRAY[${codeList(Object.keys(zeroFindingCounts))}]`;
const zeroCountsJson = sql`${JSON.stringify(zeroFindingCounts)}::jsonb`.inlineParams();

export const securityScans = governance.table(
  "security_scans",
  {
    id: uuid()
      .$type<ScanId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    runId: uuid().$type<RunId>().notNull(),
    projectId: uuid().$type<ProjectId>().notNull(),
    commitSha: text().$type<CommitSha>().notNull(),
    branch: text().notNull(),
    tool: text().$type<ScanTool>().notNull().default("slither"),
    toolVersion: text(),
    status: text().$type<ScanStatus>().notNull().default("running"),
    failureReason: text().$type<ScanFailureReason>(),
    findingCounts: jsonb().$type<m4.FindingCounts>().notNull().default(zeroFindingCounts),
    startedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("security_scans_run_id_key").on(table.runId),
    index("security_scans_project_id_started_at_id_idx").on(
      table.projectId,
      table.startedAt.desc(),
      table.id.desc(),
    ),
    check("security_scans_commit_sha_check", sql`${table.commitSha} ~ '^[0-9a-f]{40}$'`),
    check("security_scans_branch_check", nonblankText(table.branch)),
    check(
      "security_scans_tool_version_check",
      sql`${table.toolVersion} IS NULL OR ${nonblankText(table.toolVersion)}`,
    ),
    check("security_scans_tool_check", sql`${table.tool} IN (${codeList(SCAN_TOOL_VALUES)})`),
    check("security_scans_status_check", sql`${table.status} IN (${codeList(SCAN_STATUS_VALUES)})`),
    check(
      "security_scans_failure_reason_check",
      sql`${table.failureReason} IN (${codeList(SCAN_FAILURE_REASON_VALUES)})`,
    ),
    check(
      "security_scans_status_failure_reason_check",
      sql`(${table.status} = 'failed') = (${table.failureReason} IS NOT NULL)`,
    ),
    check(
      "security_scans_status_finished_at_check",
      sql`CASE WHEN ${table.status} = 'running' THEN ${table.finishedAt} IS NULL
        ELSE ${table.finishedAt} IS NOT NULL AND ${table.finishedAt} >= ${table.startedAt} END`,
    ),
    check(
      "security_scans_finding_counts_check",
      // The CASE protects JSONB key deletion on scalar inputs. JSONPath tests member types
      // and numeric bounds without casting untrusted values or relying on predicate order.
      sql`CASE WHEN jsonb_typeof(${table.findingCounts}) = 'object' THEN
        ${table.findingCounts} ?& ${findingCountKeys}
        AND ${table.findingCounts} - ${findingCountKeys} = '{}'::jsonb
        AND NOT jsonb_path_exists(
          ${table.findingCounts},
          'strict $.* ? (@.type() != "number" || @ < 0 || @ > 9007199254740991 || @ != @.floor())'
        )
        AND (${table.status} = 'succeeded' OR ${table.findingCounts} = ${zeroCountsJson})
        ELSE false END`,
    ),
  ],
);
