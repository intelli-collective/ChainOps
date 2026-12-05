// platform.project_members (Shared-Tables T-08; ADR-027 rule 4). Written by M5 only; others read
// roles live through `can()` (ADR-020 rule 1.5). Removal deletes the row; the M5 command removes
// the user's `project_run_approvers` row first, in the same transaction (ADR-027 rule 4.2).
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { projects } from "./projects.table.js";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const projectMembers = platform.table(
  "project_members",
  {
    projectId: uuid().notNull(),
    userId: uuid().notNull(),
    /** ProjectRole code (Shared-Enums §2). The sole PM can't be removed (`SOLE_PM`, service). */
    role: text().notNull(),
    /** Null = the creator, added when the project was created. */
    addedByUserId: uuid(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ name: "project_members_pkey", columns: [table.projectId, table.userId] }),
    foreignKey({
      name: "project_members_project_id_fkey",
      columns: [table.projectId],
      foreignColumns: [projects.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "project_members_user_id_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "project_members_added_by_user_id_fkey",
      columns: [table.addedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    check("project_members_role_check", sql`role IN ('pm', 'developer')`),
    // "My projects" for the signed-in user.
    index("project_members_user_id_idx").on(table.userId),
  ],
);
