// platform.audit_events: the single append-only audit log (Shared-Tables T-10; ADR-021 rule 1;
// ADR-028 rules 1–2). Written only through M5's AuditService (C-004); other modules never touch
// this table. The app role has INSERT and SELECT only and a trigger refuses UPDATE, DELETE and
// TRUNCATE (custom migration m5_audit_append_only). No updated_at: rows never change.
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { ActorType, AuditAction, AuditResourceType } from "@chainops/contracts";
import { AUDIT_ACTION_VALUES, AUDIT_RESOURCE_TYPE_VALUES } from "@chainops/contracts";
import { organizations } from "./organizations.table.js";
import { projects } from "./projects.table.js";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

/** `'a', 'b', …` for a CHECK over a closed catalogue. Values are compile-time constants. */
function sqlList(values: ReadonlyArray<string>) {
  return sql.raw(values.map((v) => `'${v}'`).join(", "));
}

export const auditEvents = platform.table(
  "audit_events",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    /** Set by the database (T-10), UTC. */
    occurredAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** ActorType code (Shared-Enums). */
    actorType: text().$type<ActorType>().notNull(),
    /** Set when actor_type = 'user'. */
    actorUserId: uuid(),
    /** Set when actor_type = 'system', e.g. `m4.auto-approval` (ADR-028 rule 2.2). */
    actorComponent: text(),
    onBehalfOfUserId: uuid(),
    /** Closed catalogue `<module>.<resource>.<verb>` (ADR-028 rule 4). */
    action: text().$type<AuditAction>().notNull(),
    resourceType: text().$type<AuditResourceType>().notNull(),
    /** Polymorphic: no foreign key (T-10). */
    resourceId: uuid().notNull(),
    organizationId: uuid().notNull(),
    /** Null for organization-level events. */
    projectId: uuid(),
    /** Typed per action (AuditDetailsByAction); never secrets (ADR-021 rule 2, ADR-028 rule 2.3). */
    details: jsonb().notNull(),
    detailsSchemaVersion: integer().notNull(),
    correlationId: text().notNull(),
    /** Unique together with `action`: a retried job cannot write twice (ADR-028 rule 2.1). */
    operationKey: text(),
  },
  (table) => [
    foreignKey({
      name: "audit_events_actor_user_id_fkey",
      columns: [table.actorUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "audit_events_on_behalf_of_user_id_fkey",
      columns: [table.onBehalfOfUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "audit_events_organization_id_fkey",
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "audit_events_project_id_fkey",
      columns: [table.projectId],
      foreignColumns: [projects.id],
    }).onDelete("restrict"),
    // NULLS DISTINCT (default): events without an operation key never collide.
    unique("audit_events_action_operation_key_key").on(table.action, table.operationKey),
    // Plain column names: a CHECK inside CREATE TABLE must not be schema-qualified.
    check(
      "audit_events_actor_check",
      sql`(actor_type = 'user' AND actor_user_id IS NOT NULL AND actor_component IS NULL)
        OR (actor_type = 'system' AND actor_user_id IS NULL AND actor_component IS NOT NULL)`,
    ),
    // Second guard behind the compile-time AuditAction type (ADR-028 rule 4).
    check("audit_events_action_check", sql`action IN (${sqlList(AUDIT_ACTION_VALUES)})`),
    check(
      "audit_events_resource_type_check",
      sql`resource_type IN (${sqlList(AUDIT_RESOURCE_TYPE_VALUES)})`,
    ),
    check("audit_events_details_check", sql`jsonb_typeof(details) = 'object'`),
    check("audit_events_details_schema_version_check", sql`details_schema_version >= 1`),
    // Dashboard recent activity (ADR-027 rule 6.1): newest first per project.
    index("audit_events_project_id_occurred_at_idx").on(
      table.projectId,
      table.occurredAt.desc(),
      table.id.desc(),
    ),
  ],
);
