// platform.notifications: the in-app inbox (Shared-Tables T-11; ADR-028 rules 5 and 7). Only the
// M5 `m5.deliver-notification` handler inserts rows; producers (M1-M4) never touch this table.
// `read_at` is the only mutable column (set by the inbox API, T-M5-018). The inbox reads through
// `notifications_recipient_user_id_created_at_idx` (#146).
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgSchema,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { AuditResourceType, NotificationType } from "@chainops/contracts";
import { AUDIT_RESOURCE_TYPE_VALUES, NOTIFICATION_TYPE_VALUES } from "@chainops/contracts";
import { organizations } from "./organizations.table.js";
import { projects } from "./projects.table.js";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

/** `'a', 'b', …` for a CHECK over a closed catalogue. Values are compile-time constants. */
function sqlList(values: ReadonlyArray<string>) {
  return sql.raw(values.map((v) => `'${v}'`).join(", "));
}

export const notifications = platform.table(
  "notifications",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    /** Resolved by M5 at delivery; current project members only (ADR-028 rule 5.2). */
    recipientUserId: uuid().notNull(),
    organizationId: uuid().notNull(),
    projectId: uuid(),
    /** NotificationType code (ADR-028 rule 7). */
    type: text().$type<NotificationType>().notNull(),
    /** Polymorphic: no foreign key (T-11). */
    resourceType: text().$type<AuditResourceType>().notNull(),
    resourceId: uuid().notNull(),
    /** Display text; never secrets (ADR-028 rule 5.4). */
    title: text().notNull(),
    body: text().notNull(),
    /** App-relative path; access is re-checked when it is opened. */
    link: text().notNull(),
    /** The producer's `eventId`. */
    sourceEventId: uuid().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Null = unread. The only mutable column. */
    readAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    foreignKey({
      name: "notifications_recipient_user_id_fkey",
      columns: [table.recipientUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "notifications_organization_id_fkey",
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "notifications_project_id_fkey",
      columns: [table.projectId],
      foreignColumns: [projects.id],
    }).onDelete("restrict"),
    // One row per (event, recipient): a job delivered twice cannot double up (TST-08).
    unique("notifications_source_event_id_recipient_user_id_key").on(
      table.sourceEventId,
      table.recipientUserId,
    ),
    // Second guards behind the compile-time types (ADR-028 rule 7; Shared-Enums).
    check("notifications_type_check", sql`type IN (${sqlList(NOTIFICATION_TYPE_VALUES)})`),
    check(
      "notifications_resource_type_check",
      sql`resource_type IN (${sqlList(AUDIT_RESOURCE_TYPE_VALUES)})`,
    ),
    // Inbox and bell (M5.7.F02): one recipient's rows, newest first; ties by id (API-17).
    index("notifications_recipient_user_id_created_at_idx").on(
      table.recipientUserId,
      table.createdAt.desc(),
      table.id.desc(),
    ),
  ],
);
