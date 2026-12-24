import type {
  AlertRuleId,
  AlertRuleType,
  AlertSeverity,
  ArtifactId,
  ProjectId,
  RegistryEntryId,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const monitor = pgSchema("monitor");
export const alertRules = monitor.table(
  "alert_rules",
  {
    id: uuid()
      .$type<AlertRuleId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    projectId: uuid().$type<ProjectId>().notNull(),
    registryEntryId: uuid().$type<RegistryEntryId>().notNull(),
    artifactId: uuid().$type<ArtifactId>().notNull(),
    name: text().notNull(),
    description: text().notNull().default(""),
    type: text().$type<AlertRuleType>().notNull().default("event"),
    severity: text().$type<AlertSeverity>().notNull(),
    contractName: text().notNull(),
    contractAddress: text().notNull(),
    // Null for Transaction rules (ADR-023 r6: evidence is direct transactions, not an event log).
    eventSignature: text(),
    threshold: bigint({ mode: "bigint" }).notNull(),
    windowMinutes: integer().notNull(),
    enabled: boolean().notNull(),
    defaultRecipients: boolean().notNull(),
    version: integer().notNull().default(1),
    createdByUserId: uuid().$type<UserId>().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("alert_rules_project_id_id_idx").on(table.projectId, table.id),
    check("alert_rules_type_check", sql`${table.type} in ('event', 'transaction')`),
    check(
      "alert_rules_event_signature_check",
      sql`(${table.type} = 'event') = (${table.eventSignature} is not null)`,
    ),
    check("alert_rules_severity_check", sql`${table.severity} in ('critical', 'warning', 'info')`),
    check("alert_rules_threshold_check", sql`${table.threshold} >= 0`),
    check("alert_rules_window_minutes_check", sql`${table.windowMinutes} > 0`),
    check("alert_rules_version_check", sql`${table.version} > 0`),
    check("alert_rules_name_check", sql`length(trim(${table.name})) between 1 and 100`),
  ],
);

export const alertRuleRecipients = monitor.table(
  "alert_rule_recipients",
  {
    ruleId: uuid()
      .$type<AlertRuleId>()
      .notNull()
      .references(() => alertRules.id),
    userId: uuid().$type<UserId>().notNull(),
  },
  (table) => [primaryKey({ columns: [table.ruleId, table.userId] })],
);
