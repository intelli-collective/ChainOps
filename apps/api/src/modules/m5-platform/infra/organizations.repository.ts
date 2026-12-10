// Organization reads for M5 services (Shared-Tables T-04, T-05). Private to M5 (ADR-002 rule 5).
// Every function takes the `OrgScope` from `ctx` and puts it in every WHERE (ADR-020 rule 7,
// DB-27). A deleted organization is not found: its tombstone makes its memberships unusable
// (ADR-024 rule 4.3, ADR-029 R-01).
import { Injectable } from "@nestjs/common";
import type { OrganizationId, OrgRole, OrgScope, UserId } from "@chainops/contracts";
import { and, asc, eq, isNull, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Tx } from "../../../platform/db/database.service.js";
import { organizationMembers } from "./tables/organization-members.table.js";
import { organizations } from "./tables/organizations.table.js";

export type OrganizationRow = typeof organizations.$inferSelect;

export interface OrganizationMemberRow {
  readonly userId: UserId;
  readonly role: OrgRole;
}

/** An organization as its member sees it: the org plus the caller's own role. */
export interface MyOrganizationRow {
  readonly id: OrganizationId;
  readonly name: string;
  readonly slug: string;
  readonly teamSize: string;
  readonly role: OrgRole;
}

export interface NewOrganization {
  readonly name: string;
  /** Already normalized (domain/org-slug.rules.ts). */
  readonly slug: string;
  readonly teamSize: string;
  /** Becomes the only Owner (FR-M5-034, BR-024). */
  readonly creatorUserId: UserId;
}

const notDeleted = isNull(organizations.deletedAt);

const myOrganizationColumns = {
  id: organizations.id,
  name: organizations.name,
  slug: organizations.slug,
  teamSize: organizations.teamSize,
  role: organizationMembers.role,
};

function toMyOrganization(row: {
  id: string;
  name: string;
  slug: string;
  teamSize: string;
  role: string;
}): MyOrganizationRow {
  // The role CHECK constraint limits stored values to OrgRole codes.
  return { ...row, id: row.id as OrganizationId, role: row.role as OrgRole };
}

@Injectable()
export class OrganizationsRepository {
  /**
   * IDs of every organization that is not deleted, oldest first. Not org-scoped on purpose: the
   * periodic-payload provider (C-006) needs one payload per organization, and no request `ctx`
   * exists there. Returns IDs only; never expose it through a route.
   */
  async listLiveIds(db: NodePgDatabase | Tx): Promise<OrganizationId[]> {
    const rows = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(notDeleted)
      .orderBy(asc(organizations.createdAt));
    return rows.map((row) => row.id as OrganizationId);
  }

  /** The organization in scope, or undefined when it does not exist or is deleted. */
  async findInTx(tx: Tx, scope: OrgScope): Promise<OrganizationRow | undefined> {
    const [row] = await tx
      .select()
      .from(organizations)
      .where(and(eq(organizations.id, scope.organizationId), notDeleted));
    return row;
  }

  /** The user's membership in the organization in scope; undefined when none or org deleted. */
  async findMemberInTx(
    tx: Tx,
    scope: OrgScope,
    userId: UserId,
  ): Promise<OrganizationMemberRow | undefined> {
    const [row] = await this.members(tx, scope, eq(organizationMembers.userId, userId));
    return row;
  }

  /** The single Owner of the organization in scope (BR-024). */
  async findOwnerInTx(tx: Tx, scope: OrgScope): Promise<OrganizationMemberRow | undefined> {
    const [row] = await this.members(tx, scope, eq(organizationMembers.role, "owner"));
    return row;
  }

  /**
   * Creates the organization and its one Owner row; the caller's transaction makes both or
   * neither. Returns `"slug_taken"` when a live organization has the slug (T-04 partial unique
   * index; also two creates racing for the same slug): `ON CONFLICT DO NOTHING` keeps the
   * transaction usable, so no error is thrown.
   */
  async insertWithOwnerInTx(
    tx: Tx,
    input: NewOrganization,
  ): Promise<MyOrganizationRow | "slug_taken"> {
    const [org] = await tx
      .insert(organizations)
      .values({
        name: input.name,
        slug: input.slug,
        teamSize: input.teamSize,
        createdByUserId: input.creatorUserId,
      })
      .onConflictDoNothing({ target: organizations.slug, where: notDeleted })
      .returning({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        teamSize: organizations.teamSize,
      });
    if (!org) return "slug_taken";
    // addedByUserId stays null: "the creator, added when the organization was created" (T-05).
    await tx
      .insert(organizationMembers)
      .values({ organizationId: org.id, userId: input.creatorUserId, role: "owner" });
    return toMyOrganization({ ...org, role: "owner" });
  }

  /**
   * The organizations the user belongs to, by name. Scoped by the user, not an org: this is the
   * one read that spans organizations, and it only returns the caller's own memberships.
   */
  async listForUserInTx(tx: Tx, userId: UserId): Promise<MyOrganizationRow[]> {
    const rows = await tx
      .select(myOrganizationColumns)
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(and(eq(organizationMembers.userId, userId), notDeleted))
      .orderBy(asc(organizations.name), asc(organizations.id));
    return rows.map(toMyOrganization);
  }

  /**
   * The organization with this slug, only if the user is a member. A non-member, an unknown
   * slug and a deleted organization all give `undefined`, so the caller answers one 404 and
   * never reveals that the organization exists (API-06, ADR-020 rule 1.7).
   */
  async findBySlugForUserInTx(
    tx: Tx,
    slug: string,
    userId: UserId,
  ): Promise<MyOrganizationRow | undefined> {
    const [row] = await tx
      .select(myOrganizationColumns)
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(and(eq(organizations.slug, slug), eq(organizationMembers.userId, userId), notDeleted));
    return row && toMyOrganization(row);
  }

  private async members(tx: Tx, scope: OrgScope, filter: SQL): Promise<OrganizationMemberRow[]> {
    const rows = await tx
      .select({ userId: organizationMembers.userId, role: organizationMembers.role })
      .from(organizationMembers)
      .innerJoin(organizations, eq(organizations.id, organizationMembers.organizationId))
      .where(and(eq(organizationMembers.organizationId, scope.organizationId), notDeleted, filter));
    // The role CHECK constraint limits stored values to OrgRole codes.
    return rows.map((row) => ({ userId: row.userId as UserId, role: row.role as OrgRole }));
  }
}
