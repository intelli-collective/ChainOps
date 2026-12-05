// platform.organizations: the tenant (Shared-Tables T-04; ADR-024 rule 4). Written by M5 only;
// other modules see an organization through `can()` and the request context, never this table.
// There is no owner column: the Owner is the one `organization_members` row with role `owner`.
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  pgSchema,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./users.table.js";

const platform = pgSchema("platform");

export const organizations = platform.table(
  "organizations",
  {
    id: uuid()
      .primaryKey()
      .default(sql`uuidv7()`),
    name: text().notNull(),
    slug: text().notNull(),
    /** Wizard choice; the value set is owned by the M5 UI (T-04, LATER). */
    teamSize: text().notNull(),
    createdByUserId: uuid().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** Tombstone (ADR-024 rule 4.3). Normal reads hide deleted organizations. */
    deletedAt: timestamp({ withTimezone: true }),
    /** Null while not deleted, or when the system deleted it (SC-3). */
    deletedByUserId: uuid(),
  },
  (table) => [
    foreignKey({
      name: "organizations_created_by_user_id_fkey",
      columns: [table.createdByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    foreignKey({
      name: "organizations_deleted_by_user_id_fkey",
      columns: [table.deletedByUserId],
      foreignColumns: [users.id],
    }).onDelete("restrict"),
    // PROPOSED (T-04): the slug is unique among organizations that are not deleted.
    uniqueIndex("organizations_slug_key")
      .on(table.slug)
      .where(sql`deleted_at IS NULL`),
    check(
      "organizations_deleted_by_user_id_check",
      sql`deleted_by_user_id IS NULL OR deleted_at IS NOT NULL`,
    ),
  ],
);
