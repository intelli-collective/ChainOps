// platform.project_run_approvers: the run-approver list (Shared-Tables T-09; ADR-020 rule 3.2).
// Written by M5 only, PM only (`project.approverList.edit`); read by `can(…, 'run.approve', …)`.
// The user must be a `developer` member: membership is a foreign key, the role is a service check.
import { foreignKey, pgSchema, primaryKey, timestamp, uuid } from "drizzle-orm/pg-core";
import { projectMembers } from "./project-members.table.js";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const projectRunApprovers = platform.table(
  "project_run_approvers",
  {
    projectId: uuid().notNull(),
    userId: uuid().notNull(),
    /** The PM who added the approver. */
    addedByUserId: uuid().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ name: "project_run_approvers_pkey", columns: [table.projectId, table.userId] }),
    // PROPOSED (SC-2 composite key): an approver is always a member of the same project.
    // RESTRICT, not CASCADE: removing a member must delete this row explicitly (ADR-027 r4.2),
    // so a forgotten step fails loudly instead of being hidden in the database.
    foreignKey({
      name: "project_run_approvers_project_id_user_id_fkey",
      columns: [table.projectId, table.userId],
      foreignColumns: [projectMembers.projectId, projectMembers.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "project_run_approvers_added_by_user_id_fkey",
      columns: [table.addedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
  ],
);
