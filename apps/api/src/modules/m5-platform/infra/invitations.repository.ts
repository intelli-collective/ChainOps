// Invitation reads and writes (Shared-Tables T-06 and the private invitation_tokens table).
// Private to M5 (ADR-002 rule 5). Every function takes the `OrgScope` from `ctx` and puts it in
// every WHERE (ADR-020 rule 7, DB-27). This ticket (#167) handles organization invitations only,
// so every query also pins `project_id IS NULL`; the project-invite ticket adds its own scope.
import { Injectable } from "@nestjs/common";
import type { InvitationId, OrgScope, UserId } from "@chainops/contracts";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { invitationTokens } from "./tables/invitation-tokens.table.js";
import { invitations } from "./tables/invitations.table.js";
import { organizationMembers } from "./tables/organization-members.table.js";
import { organizations } from "./tables/organizations.table.js";
import { users } from "./tables/users.table.js";

export type InvitationRow = typeof invitations.$inferSelect;
export type InvitationTokenKind = "link" | "email";

/** A row for the People page: the invitation plus the inviter's display name. */
export interface InvitationListRow extends InvitationRow {
  readonly invitedByName: string | null;
}

export interface NewInvitation {
  /** Already normalized (`normalizeEmail`). */
  readonly email: string;
  readonly role: "admin" | "member";
  readonly invitedByUserId: UserId;
  readonly expiresAt: Date;
}

/** The invitation a presented token belongs to, with what the accept screen may show. */
export interface InvitationByTokenRow {
  readonly invitation: InvitationRow;
  readonly token: { readonly voidedAt: Date | null };
  readonly organizationSlug: string;
  readonly organizationName: string;
  readonly organizationDeletedAt: Date | null;
  readonly invitedByName: string | null;
}

/** ASSUMPTION: no paging until an organization has more pending invitations than this. */
export const MAX_LISTED_INVITATIONS = 200;

const orgScoped = (scope: OrgScope) =>
  and(eq(invitations.organizationId, scope.organizationId), isNull(invitations.projectId));

@Injectable()
export class InvitationsRepository {
  /** True when a user with this normalized e-mail is already a member of the organization. */
  async isOrgMemberByEmailInTx(tx: Tx, scope: OrgScope, normalizedEmail: string): Promise<boolean> {
    const [row] = await tx
      .select({ userId: organizationMembers.userId })
      .from(organizationMembers)
      .innerJoin(users, eq(users.id, organizationMembers.userId))
      .where(
        and(
          eq(organizationMembers.organizationId, scope.organizationId),
          eq(users.email, normalizedEmail),
        ),
      );
    return row !== undefined;
  }

  /** The pending organization invitation for this e-mail, locked so two re-invites queue up. */
  async findPendingByEmailForUpdateInTx(
    tx: Tx,
    scope: OrgScope,
    normalizedEmail: string,
  ): Promise<InvitationRow | undefined> {
    const [row] = await tx
      .select()
      .from(invitations)
      .where(
        and(
          orgScoped(scope),
          eq(invitations.email, normalizedEmail),
          eq(invitations.status, "pending"),
        ),
      )
      .for("update");
    return row;
  }

  async findForUpdateInTx(
    tx: Tx,
    scope: OrgScope,
    id: InvitationId,
  ): Promise<InvitationRow | undefined> {
    const [row] = await tx
      .select()
      .from(invitations)
      .where(and(orgScoped(scope), eq(invitations.id, id)))
      .for("update");
    return row;
  }

  async insertInTx(tx: Tx, scope: OrgScope, invitation: NewInvitation): Promise<InvitationRow> {
    const [row] = await tx
      .insert(invitations)
      .values({ organizationId: scope.organizationId, ...invitation })
      .returning();
    return row!;
  }

  /**
   * Revokes a pending invitation and voids its tokens. `byUserId` null = the system (re-invite).
   * Does nothing for an invitation that is not pending.
   */
  async revokeInTx(
    tx: Tx,
    scope: OrgScope,
    id: InvitationId,
    byUserId: UserId | null,
    now: Date,
  ): Promise<void> {
    await tx
      .update(invitations)
      .set({ status: "revoked", revokedAt: now, revokedByUserId: byUserId, updatedAt: now })
      .where(and(orgScoped(scope), eq(invitations.id, id), eq(invitations.status, "pending")));
    await this.voidTokensInTx(tx, id, now);
  }

  async setExpiryInTx(
    tx: Tx,
    scope: OrgScope,
    id: InvitationId,
    expiresAt: Date,
    now: Date,
  ): Promise<void> {
    await tx
      .update(invitations)
      .set({ expiresAt, updatedAt: now })
      .where(and(orgScoped(scope), eq(invitations.id, id), eq(invitations.status, "pending")));
  }

  /** Pending organization invitations, newest first; ties by id (API-17). */
  async listPendingInTx(tx: Tx, scope: OrgScope): Promise<InvitationListRow[]> {
    const rows = await tx
      .select({ invitation: invitations, invitedByName: users.fullName })
      .from(invitations)
      .leftJoin(users, eq(users.id, invitations.invitedByUserId))
      .where(and(orgScoped(scope), eq(invitations.status, "pending")))
      .orderBy(desc(invitations.createdAt), desc(invitations.id))
      .limit(MAX_LISTED_INVITATIONS);
    return rows.map((row) => ({ ...row.invitation, invitedByName: row.invitedByName }));
  }

  /** Stores a token hash. The raw token never reaches this layer (ADR-021). */
  async insertTokenInTx(
    tx: Tx,
    invitationId: InvitationId,
    kind: InvitationTokenKind,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await tx.insert(invitationTokens).values({ invitationId, kind, tokenHash, expiresAt });
  }

  /** Voids every live token of the invitation, or only those of one `kind`. */
  async voidTokensInTx(
    tx: Tx,
    invitationId: InvitationId,
    now: Date,
    kind?: InvitationTokenKind,
  ): Promise<void> {
    await tx
      .update(invitationTokens)
      .set({ voidedAt: now })
      .where(
        and(
          eq(invitationTokens.invitationId, invitationId),
          isNull(invitationTokens.voidedAt),
          kind === undefined ? undefined : eq(invitationTokens.kind, kind),
        ),
      );
  }

  /**
   * The invitation behind a token hash (accept, preview and invite-mode sign-up, #187). Not
   * scoped by organization: the caller has none yet, and the token is what proves the right to
   * read this one row. Organization invitations only.
   */
  async findByTokenHashInTx(tx: Tx, tokenHash: string): Promise<InvitationByTokenRow | undefined> {
    const [row] = await tx
      .select({
        invitation: invitations,
        voidedAt: invitationTokens.voidedAt,
        organizationSlug: organizations.slug,
        organizationName: organizations.name,
        organizationDeletedAt: organizations.deletedAt,
        invitedByName: users.fullName,
      })
      .from(invitationTokens)
      .innerJoin(invitations, eq(invitations.id, invitationTokens.invitationId))
      .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
      .leftJoin(users, eq(users.id, invitations.invitedByUserId))
      .where(and(eq(invitationTokens.tokenHash, tokenHash), isNull(invitations.projectId)));
    if (!row) return undefined;
    const { voidedAt, ...rest } = row;
    return { ...rest, token: { voidedAt } };
  }

  /**
   * Adds the membership the invitation grants. False when the person is already a member: their
   * existing role is kept.
   */
  async addOrgMemberInTx(
    tx: Tx,
    scope: OrgScope,
    member: { userId: UserId; role: "admin" | "member"; addedByUserId: UserId },
  ): Promise<boolean> {
    const added = await tx
      .insert(organizationMembers)
      .values({ organizationId: scope.organizationId, ...member })
      .onConflictDoNothing()
      .returning({ userId: organizationMembers.userId });
    return added.length > 0;
  }

  async findOrgRoleInTx(tx: Tx, scope: OrgScope, userId: UserId): Promise<string | undefined> {
    const [row] = await tx
      .select({ role: organizationMembers.role })
      .from(organizationMembers)
      .where(
        and(
          eq(organizationMembers.organizationId, scope.organizationId),
          eq(organizationMembers.userId, userId),
        ),
      );
    return row?.role;
  }

  async markAcceptedInTx(
    tx: Tx,
    scope: OrgScope,
    id: InvitationId,
    byUserId: UserId,
    now: Date,
  ): Promise<void> {
    await tx
      .update(invitations)
      .set({ status: "accepted", acceptedAt: now, acceptedByUserId: byUserId, updatedAt: now })
      .where(and(orgScoped(scope), eq(invitations.id, id), eq(invitations.status, "pending")));
    await this.voidTokensInTx(tx, id, now);
  }

  /**
   * What the e-mail job needs, in one read inside its transaction: the invitation, the
   * organization's name, and nothing else. Not scoped to a request `ctx`: the job re-authorized
   * itself with `forJob` before it got here and addresses the invitation by ID only.
   */
  async findForEmailInTx(
    tx: Tx,
    id: InvitationId,
  ): Promise<{ invitation: InvitationRow; organizationName: string } | undefined> {
    const [row] = await tx
      .select({ invitation: invitations, organizationName: organizations.name })
      .from(invitations)
      .innerJoin(organizations, eq(organizations.id, invitations.organizationId))
      .where(
        and(eq(invitations.id, id), isNull(invitations.projectId), isNull(organizations.deletedAt)),
      );
    return row;
  }
}
