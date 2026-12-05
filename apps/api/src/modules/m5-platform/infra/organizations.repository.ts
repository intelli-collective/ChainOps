// Organization reads for M5 services (Shared-Tables T-04, T-05). Private to M5 (ADR-002 rule 5).
// Every function takes the `OrgScope` from `ctx` and puts it in every WHERE (ADR-020 rule 7,
// DB-27). A deleted organization is not found: its tombstone makes its memberships unusable
// (ADR-024 rule 4.3, ADR-029 R-01).
import { Injectable } from "@nestjs/common";
import type { OrgRole, OrgScope, UserId } from "@chainops/contracts";
import { and, eq, isNull, type SQL } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { organizationMembers } from "./tables/organization-members.table.js";
import { organizations } from "./tables/organizations.table.js";

export type OrganizationRow = typeof organizations.$inferSelect;

export interface OrganizationMemberRow {
  readonly userId: UserId;
  readonly role: OrgRole;
}

const notDeleted = isNull(organizations.deletedAt);

@Injectable()
export class OrganizationsRepository {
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
