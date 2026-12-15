// platform.invitations (Shared-Tables T-06; ADR-027 rule 2, ADR-019 rule 9.4). Written by M5 only;
// no other module reads it. `expired` is never stored: it is derived when read (`pending` and
// `expires_at` in the past, ADR-027 rule 2.2).
// This ticket (#167) only writes organization invitations (`project_id` null). The scope CHECK
// below also allows project invitations, so the project-invite ticket needs no second migration.
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations.table.js";
import { projects } from "./projects.table.js";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const invitations = platform.table(
  "invitations",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    organizationId: uuid().notNull(),
    /** Null = organization invitation; set = project invitation. */
    projectId: uuid(),
    /** Stored normalized like `users.email` (trimmed, lower-cased). */
    email: text().notNull(),
    /** OrgRole `admin` / `member` for organization scope; ProjectRole for project scope. */
    role: text().notNull(),
    /** InvitationStatus codes stored: `pending` / `accepted` / `revoked`. */
    status: text().notNull().default("pending"),
    invitedByUserId: uuid().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** 7 days after creation; "Resend" sets a new value (ADR-027 rule 2.6). */
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    acceptedAt: timestamp({ withTimezone: true }),
    acceptedByUserId: uuid(),
    revokedAt: timestamp({ withTimezone: true }),
    /** Null with `revoked_at` set = the system (re-invite, organization delete). */
    revokedByUserId: uuid(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "invitations_organization_id_fkey",
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "invitations_project_id_fkey",
      columns: [table.projectId],
      foreignColumns: [projects.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "invitations_invited_by_user_id_fkey",
      columns: [table.invitedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "invitations_accepted_by_user_id_fkey",
      columns: [table.acceptedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "invitations_revoked_by_user_id_fkey",
      columns: [table.revokedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    check("invitations_status_check", sql`status IN ('pending', 'accepted', 'revoked')`),
    // IMP-D-005 A: the role set follows the scope.
    check(
      "invitations_role_scope_check",
      sql`(project_id IS NULL AND role IN ('admin', 'member')) OR (project_id IS NOT NULL AND role IN ('pm', 'developer'))`,
    ),
    check("invitations_email_check", sql`email = lower(btrim(email))`),
    // ADR-027 rule 2.5 backstop: one pending invitation per (scope, e-mail). Two partial indexes
    // because NULL `project_id` values never collide in a plain unique key.
    uniqueIndex("invitations_pending_org_email_key")
      .on(table.organizationId, table.email)
      .where(sql`status = 'pending' AND project_id IS NULL`),
    uniqueIndex("invitations_pending_project_email_key")
      .on(table.organizationId, table.projectId, table.email)
      .where(sql`status = 'pending' AND project_id IS NOT NULL`),
    // The People page: one organization's invitations, newest first; ties by id (API-17).
    index("invitations_organization_id_created_at_idx").on(
      table.organizationId,
      table.createdAt.desc(),
      table.id.desc(),
    ),
  ],
);
