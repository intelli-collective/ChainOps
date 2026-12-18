// M4-private per-scan occurrences (Shared-Tables §10 reserves the name `finding_observations`).
// Not T-23: governance.findings keeps lifecycle and identity (#222). The scan foreign key is here (same schema, like
// policy_evaluations); the project foreign key, insert guards and grants are in the custom migration.
import {
  FINDING_CONFIDENCE_VALUES,
  FINDING_SEVERITY_VALUES,
  type FindingConfidence,
  type FindingSeverity,
  type ProjectId,
  type ScanId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { codeList } from "./code-list.js";
import { nonblankText } from "./nonblank-text.js";
import { securityScans } from "./security-scans.table.js";

const governance = pgSchema("governance");

export const FINDING_ORIGIN_VALUES = ["project", "dependency", "mixed", "unknown"] as const;
export type FindingObservationOrigin = (typeof FINDING_ORIGIN_VALUES)[number];

export const findingObservations = governance.table(
  "finding_observations",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    scanId: uuid()
      .$type<ScanId>()
      .notNull()
      .references(() => securityScans.id, { onDelete: "restrict" }),
    // Copy of the scan's project, checked against the scan by an insert trigger.
    projectId: uuid().$type<ProjectId>().notNull(),
    ordinal: integer().notNull(),
    detector: text().notNull(),
    severity: text().$type<FindingSeverity>().notNull(),
    confidence: text().$type<FindingConfidence>().notNull(),
    title: text().notNull(),
    description: text().notNull(),
    file: text(),
    line: integer(),
    contract: text(),
    functionSignature: text(),
    origin: text().$type<FindingObservationOrigin>().notNull(),
    fingerprintVersion: integer().notNull(),
    fingerprint: text().notNull(),
    evidence: jsonb().$type<ReadonlyArray<ReadonlyArray<string | null>>>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Several observations per scan (and per run); only the position is unique.
    unique("finding_observations_scan_id_ordinal_key").on(table.scanId, table.ordinal),
    index("finding_observations_scan_id_severity_ordinal_idx").on(
      table.scanId,
      table.severity,
      table.ordinal,
    ),
    check("finding_observations_ordinal_check", sql`${table.ordinal} >= 1`),
    check(
      "finding_observations_detector_check",
      sql`${table.detector} ~ '^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$'`,
    ),
    check(
      "finding_observations_severity_check",
      sql`${table.severity} IN (${codeList(FINDING_SEVERITY_VALUES)})`,
    ),
    check(
      "finding_observations_confidence_check",
      sql`${table.confidence} IN (${codeList(FINDING_CONFIDENCE_VALUES)})`,
    ),
    check(
      "finding_observations_origin_check",
      sql`${table.origin} IN (${codeList(FINDING_ORIGIN_VALUES)})`,
    ),
    check(
      "finding_observations_text_check",
      sql`${nonblankText(table.title)} AND char_length(${table.title}) <= 256
        AND ${nonblankText(table.description)} AND char_length(${table.description}) <= 500`,
    ),
    check(
      "finding_observations_location_check",
      sql`(${table.file} IS NULL OR (${nonblankText(table.file)} AND char_length(${table.file}) <= 1024))
        AND (${table.line} IS NULL OR (${table.line} >= 1 AND ${table.file} IS NOT NULL))
        AND (${table.contract} IS NULL OR (${nonblankText(table.contract)} AND char_length(${table.contract}) <= 256))
        AND (${table.functionSignature} IS NULL OR (${nonblankText(table.functionSignature)} AND char_length(${table.functionSignature}) <= 256))`,
    ),
    check(
      "finding_observations_fingerprint_check",
      sql`${table.fingerprintVersion} >= 1 AND ${table.fingerprint} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "finding_observations_evidence_check",
      sql`jsonb_typeof(${table.evidence}) = 'array' AND octet_length(${table.evidence}::text) <= 1048576`,
    ),
  ],
);
