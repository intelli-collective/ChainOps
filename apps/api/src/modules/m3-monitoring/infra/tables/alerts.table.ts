import type {
  AlertId,
  AlertRuleId,
  AlertSeverity,
  AlertState,
  ProjectId,
  RegistryEntryId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { alertRules } from "./alert-rules.table.js";

const monitor = pgSchema("monitor");
export const alerts = monitor.table(
  "alerts",
  {
    id: uuid()
      .$type<AlertId>()
      .primaryKey()
      .default(sql`uuidv7()`),
    projectId: uuid().$type<ProjectId>().notNull(),
    ruleId: uuid()
      .$type<AlertRuleId>()
      .notNull()
      .references(() => alertRules.id, { onDelete: "restrict" }),
    ruleVersion: integer().notNull(),
    registryEntryId: uuid().$type<RegistryEntryId>().notNull(),
    ruleName: text().notNull(),
    contractName: text().notNull(),
    contractAddress: text().notNull(),
    eventSignature: text().notNull(),
    severity: text().$type<AlertSeverity>().notNull(),
    state: text().$type<AlertState>().notNull().default("open"),
    occurrences: bigint({ mode: "bigint" })
      .notNull()
      .default(sql`1`),
    firstTriggeredAt: timestamp({ withTimezone: true }).notNull(),
    lastTriggeredAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("alerts_one_unresolved_rule_target")
      .on(table.ruleId, table.ruleVersion, table.registryEntryId)
      .where(sql`${table.state} in ('open','acknowledged')`),
    index("alerts_project_last_triggered_idx").on(
      table.projectId,
      table.lastTriggeredAt.desc(),
      table.id.desc(),
    ),
    check("alerts_state_check", sql`${table.state} in ('open','acknowledged','resolved')`),
    check("alerts_severity_check", sql`${table.severity} in ('critical','warning','info')`),
    // ADR-023 r5.3: a reorg may take back every counted window; the alert is never auto-resolved.
    check("alerts_occurrences_check", sql`${table.occurrences} >= 0`),
    check("alerts_rule_version_check", sql`${table.ruleVersion} > 0`),
    check("alerts_address_check", sql`${table.contractAddress} ~ '^0x[0-9a-f]{40}$'`),
    check("alerts_trigger_times_check", sql`${table.lastTriggeredAt} >= ${table.firstTriggeredAt}`),
  ],
);

/** One counted match per rule version/window, including after an alert is resolved. */
export const alertWindows = monitor.table(
  "alert_windows",
  {
    ruleId: uuid()
      .$type<AlertRuleId>()
      .notNull()
      .references(() => alertRules.id, { onDelete: "restrict" }),
    ruleVersion: integer().notNull(),
    windowStart: timestamp({ withTimezone: true }).notNull(),
    windowEnd: timestamp({ withTimezone: true }).notNull(),
    alertId: uuid()
      .$type<AlertId>()
      .notNull()
      .references(() => alerts.id, { onDelete: "restrict" }),
    observedCount: bigint({ mode: "bigint" }).notNull(),
    /** Set when a reorg removed the evidence that counted this window (ADR-023 r5.3). */
    invalidatedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.ruleId, table.ruleVersion, table.windowStart] }),
    check("alert_windows_bounds_check", sql`${table.windowEnd} > ${table.windowStart}`),
    check("alert_windows_count_check", sql`${table.observedCount} > 0`),
    check("alert_windows_version_check", sql`${table.ruleVersion} > 0`),
  ],
);
