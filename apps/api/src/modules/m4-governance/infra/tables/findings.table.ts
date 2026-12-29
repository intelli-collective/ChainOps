// Shared-Tables T-23. Cross-module foreign keys and evidence protection are in custom SQL.
import {
  FINDING_CONFIDENCE_VALUES,
  FINDING_PRESENCE_VALUES,
  FINDING_SEVERITY_VALUES,
  type FindingConfidence,
  type FindingId,
  type FindingPresence,
  type FindingSeverity,
  type ProjectId,
  type RunId,
  type UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { codeList } from "./code-list.js";
import { nonblankText } from "./nonblank-text.js";

const governance = pgSchema("governance");

export const findings = governance.table(
  "findings",
  {
    id: uuid()
      .$type<FindingId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    projectId: uuid().$type<ProjectId>().notNull(),
    identityHash: text().notNull(),
    detector: text().notNull(),
    severity: text().$type<FindingSeverity>().notNull(),
    confidence: text().$type<FindingConfidence>().notNull(),
    title: text().notNull(),
    // Null when Slither gave no location (for example a pragma finding); never invented (#222).
    file: text(),
    line: integer(),
    contract: text(),
    presence: text().$type<FindingPresence>().notNull(),
    firstSeenRunId: uuid().$type<RunId>().notNull(),
    lastSeenRunId: uuid().$type<RunId>().notNull(),
    fixedInRunId: uuid().$type<RunId>(),
    acknowledgedAt: timestamp({ withTimezone: true }),
    acknowledgedByUserId: uuid().$type<UserId>(),
    acknowledgementNote: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("findings_project_id_identity_hash_key").on(table.projectId, table.identityHash),
    index("findings_project_id_presence_severity_idx").on(
      table.projectId,
      table.presence,
      table.severity,
    ),
    check("findings_identity_hash_check", nonblankText(table.identityHash)),
    check("findings_detector_check", nonblankText(table.detector)),
    check("findings_title_check", nonblankText(table.title)),
    check("findings_file_check", nonblankText(table.file)),
    check("findings_contract_check", nonblankText(table.contract)),
    check(
      "findings_severity_check",
      sql`${table.severity} IN (${codeList(FINDING_SEVERITY_VALUES)})`,
    ),
    check(
      "findings_confidence_check",
      sql`${table.confidence} IN (${codeList(FINDING_CONFIDENCE_VALUES)})`,
    ),
    check("findings_line_check", sql`${table.line} > 0`),
    check(
      "findings_presence_check",
      sql`${table.presence} IN (${codeList(FINDING_PRESENCE_VALUES)})`,
    ),
    check(
      "findings_presence_fixed_in_run_id_check",
      sql`(${table.presence} = 'fixed') = (${table.fixedInRunId} IS NOT NULL)`,
    ),
    check(
      "findings_acknowledgement_check",
      sql`(
        ${table.acknowledgedAt} IS NULL AND ${table.acknowledgedByUserId} IS NULL
        AND ${table.acknowledgementNote} IS NULL
      ) OR (
        ${table.acknowledgedAt} IS NOT NULL AND ${table.acknowledgedByUserId} IS NOT NULL
        AND ${table.presence} <> 'fixed'
      )`,
    ),
  ],
);
