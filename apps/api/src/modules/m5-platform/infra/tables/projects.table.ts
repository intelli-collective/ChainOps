// platform.projects (Shared-Tables T-07; ADR-020 rule 3.2; ADR-024). Written by M5 only. Other
// modules ask `can()`, `assertProjectActiveInTx` or `getLifecycle`, never join this table (DB-23).
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { organizations } from "./organizations.table.js";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const projects = platform.table(
  "projects",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    organizationId: uuid().notNull(),
    name: text().notNull(),
    description: text(),
    /** Framework code (Shared-Enums §11): `hardhat` only in MVP. */
    framework: text().notNull(),
    /** Governance setting, PM only (ADR-020 rule 3.1; FR-M5-089). */
    allowSelfApproval: boolean().notNull().default(false),
    /** Becomes the first PM (DEC-M5-002/007). */
    createdByUserId: uuid().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Archive state; both archive columns are cleared on restore (ADR-005 rule 22). */
    archivedAt: timestamp({ withTimezone: true }),
    archivedByUserId: uuid(),
    /** Tombstone, only on an archived project (ADR-024 rule 3). */
    deletedAt: timestamp({ withTimezone: true }),
    deletedByUserId: uuid(),
  },
  (table) => [
    foreignKey({
      name: "projects_organization_id_fkey",
      columns: [table.organizationId],
      foreignColumns: [organizations.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "projects_created_by_user_id_fkey",
      columns: [table.createdByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "projects_archived_by_user_id_fkey",
      columns: [table.archivedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "projects_deleted_by_user_id_fkey",
      columns: [table.deletedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    // PROPOSED (T-07): the name is unique per organization among projects that are not deleted.
    uniqueIndex("projects_organization_id_name_key")
      .on(table.organizationId, table.name)
      .where(sql`deleted_at IS NULL`),
    check("projects_framework_check", sql`framework IN ('hardhat')`),
    check(
      "projects_archived_by_user_id_check",
      sql`archived_by_user_id IS NULL OR archived_at IS NOT NULL`,
    ),
    check(
      "projects_deleted_by_user_id_check",
      sql`deleted_by_user_id IS NULL OR deleted_at IS NOT NULL`,
    ),
    // ADR-024 rule 3: only an archived project can be deleted, and it stays archived.
    check("projects_deleted_at_check", sql`deleted_at IS NULL OR archived_at IS NOT NULL`),
  ],
);
