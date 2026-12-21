// Preview and accept an organization invitation (M5.5.F02, ADR-027 rule 2, ADR-019 rule 9.4,
// #187). Accepting needs the token from the link AND a signed-in account whose e-mail is the
// invited one. The membership, the invitation's state and the audit event commit together (R11).
import { Inject, Injectable } from "@nestjs/common";
import {
  type InvitationId,
  m5,
  type OrganizationId,
  type Result,
  type UserId,
} from "@chainops/contracts";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import {
  type InvitationRefusal,
  invitationRefusal,
  type OrgInvitationRole,
} from "../domain/invitation.rules.js";
import {
  type InvitationByTokenRow,
  InvitationsRepository,
} from "../infra/invitations.repository.js";
import { UsersRepository } from "../infra/users.repository.js";
import { hashInvitationToken } from "./invitation-token.js";

/** What someone holding the link may see before accepting (Permission-Catalogue, `@Public`). */
export interface InvitationPreview {
  readonly inviterName: string | null;
  readonly organizationName: string;
}

export interface AcceptedInvitation {
  readonly organizationSlug: string;
  readonly organizationName: string;
  /** The role the person now has: the invited one, or the one they already had. */
  readonly role: "owner" | OrgInvitationRole;
}

/** Display texts from Error-Codes.md (M5 rows). */
const REFUSALS = {
  M5_INVITATION_ALREADY_ACCEPTED: "This invitation was already used.",
  M5_INVITATION_REVOKED: "This invitation is no longer valid.",
  M5_INVITATION_EXPIRED: "This invitation has expired. Ask for a new one.",
} as const satisfies Record<InvitationRefusal, string>;

const unknownLink = (): Result<never> =>
  fail("notFound", "M5_INVITATION_NOT_FOUND", "This invitation link is not valid.");

const refused = (code: InvitationRefusal): Result<never> => fail("conflict", code, REFUSALS[code]);

/** An organization that was deleted takes its invitations with it (Error-Codes.md). */
function refusalOf(found: InvitationByTokenRow, now: Date): InvitationRefusal | undefined {
  if (found.organizationDeletedAt !== null) return "M5_INVITATION_REVOKED";
  return invitationRefusal(found.invitation, found.token, now);
}

@Injectable()
export class AcceptInvitationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly invitations: InvitationsRepository,
    private readonly users: UsersRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    private readonly contexts: CallContextFactory,
  ) {}

  async preview(token: string): Promise<Result<InvitationPreview>> {
    const found = await this.database.withTransaction((tx) => this.find(tx, token));
    if (!found) return unknownLink();
    const refusal = refusalOf(found, new Date());
    if (refusal) return refused(refusal);
    return ok({ inviterName: found.invitedByName, organizationName: found.organizationName });
  }

  async accept(userId: UserId, token: string): Promise<Result<AcceptedInvitation>> {
    const first = await this.database.withTransaction((tx) => this.find(tx, token));
    if (!first) return unknownLink();
    const organizationId = first.invitation.organizationId as OrganizationId;
    const id = first.invitation.id as InvitationId;
    const scope = { organizationId };
    // The person is not a member yet, so the organization comes from the invitation the token
    // names, never from the client (BE-20).
    const ctx = this.contexts.create({ actor: { kind: "user", userId }, organizationId });
    await this.permissions.assertCan(ctx, "invitation.accept", {
      type: "invitation",
      id,
      organizationId,
    });

    return this.database.withTransaction(async (tx): Promise<Result<AcceptedInvitation>> => {
      // Lock first, then read: a second accept, a revoke or a resend waits here, and the read
      // below sees what the winner committed.
      await this.invitations.findForUpdateInTx(tx, scope, id);
      const found = await this.find(tx, token);
      if (!found) return unknownLink();
      const now = new Date();
      const refusal = refusalOf(found, now);
      if (refusal) return refused(refusal);

      const user = await this.users.findProfile(tx, userId);
      if (user?.email !== found.invitation.email) {
        return fail(
          "denied",
          "M5_INVITATION_EMAIL_MISMATCH",
          "Sign in with the e-mail address this invitation was sent to.",
        );
      }

      const invited = found.invitation.role as OrgInvitationRole;
      const added = await this.invitations.addOrgMemberInTx(tx, scope, {
        userId,
        role: invited,
        addedByUserId: found.invitation.invitedByUserId as UserId,
      });
      // ASSUMPTION: someone who is already a member keeps their role; the invitation is used up.
      const role = added
        ? invited
        : ((await this.invitations.findOrgRoleInTx(
            tx,
            scope,
            userId,
          )) as AcceptedInvitation["role"]);
      await this.invitations.markAcceptedInTx(tx, scope, id, userId, now);
      await this.audit.recordInTx(tx, ctx, {
        action: "m5.invitation.accepted",
        resource: { type: "invitation", id },
        organizationId,
        details: { invitationId: id, scope: "organization", role: invited },
        detailsSchemaVersion: 1,
      });
      return ok({
        organizationSlug: found.organizationSlug,
        organizationName: found.organizationName,
        role,
      });
    });
  }

  private find(tx: Tx, token: string): Promise<InvitationByTokenRow | undefined> {
    return this.invitations.findByTokenHashInTx(tx, hashInvitationToken(token));
  }
}
