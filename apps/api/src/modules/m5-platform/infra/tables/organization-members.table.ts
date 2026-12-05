// platform.organization_members (Shared-Tables T-05; ADR-020 rule 4). Written by M5 only.
// Removing a member deletes the row; an organization delete leaves the rows and the org
// tombstone makes them unusable (ADR-029 R-01, no `removed_at` column).
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  pgSchema,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations.table.js";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const organizationMembers = platform.table(
  "organization_members",
  {
    organizationId: uuid().notNull(),
    userId: uuid().notNull(),
    /** OrgRole code (Shared-Enums §1). */
    role: text().notNull(),
    /** Null = the creator, added when the organization was created. */
    addedByUserId: uuid(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Changes on a role change. */
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      name: "organization_members_pkey",
      columns: [table.organizationId, table.userId],
    }),
    foreignKey({
      name: "organization_members_organization_id_fkey",
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "organization_members_user_id_fkey",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "organization_members_added_by_user_id_fkey",
      columns: [table.addedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    check("organization_members_role_check", sql`role IN ('owner', 'admin', 'member')`),
    // BR-024 backstop (ADR-020 rule 4.5): at most one Owner per organization. "At least one" is
    // kept by M5's commands: the Owner can't leave or be removed, and an ownership transfer
    // demotes the old Owner before it promotes the new one, in one transaction (ADR-024 r4.7).
    uniqueIndex("organization_members_organization_id_key")
      .on(table.organizationId)
      .where(sql`role = 'owner'`),
    // "My organizations" for the signed-in user.
    index("organization_members_user_id_idx").on(table.userId),
  ],
);
