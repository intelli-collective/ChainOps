// Create, resend, revoke and list organization invitations (M5.5.F02, ADR-027 rule 2, ADR-019
// rule 9.4, #167). Organization scope only; project invitations come with their own ticket.
// Every change, its audit event and the e-mail job commit in one transaction (R11). The raw link
// token is returned once to the inviter and never stored, logged or audited (ADR-021).
import { randomBytes, randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  type CallContext,
  type InvitationId,
  m1,
  m5,
  type IsoUtcString,
  type Result,
  type UserId,
  type Uuid,
} from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { emailLink } from "../domain/email-templates.js";
import { hashInvitationToken } from "./invitation-token.js";
import {
  displayStatus,
  type InvitationDisplayStatus,
  invitationExpiry,
  isPlausibleEmail,
  type OrgInvitationRole,
} from "../domain/invitation.rules.js";
import { normalizeEmail } from "../domain/sign-up.rules.js";
import { type InvitationRow, InvitationsRepository } from "../infra/invitations.repository.js";

/** ASSUMPTION: M5-internal response shapes until the web ticket needs them in contracts (R4). */
export interface InvitationItem {
  readonly id: InvitationId;
  readonly email: string;
  readonly role: OrgInvitationRole;
  readonly status: InvitationDisplayStatus;
  readonly invitedByName: string | null;
  readonly createdAt: string;
  readonly expiresAt: string;
}

/** The invitation plus its copyable link. The link is shown once and cannot be read again. */
export interface IssuedInvitation {
  readonly invitation: InvitationItem;
  readonly link: string;
}

export interface CreateInvitationInput {
  readonly email: string;
  readonly role: OrgInvitationRole;
}

const MESSAGES = {
  emailInvalid: "Enter a valid e-mail address.",
  alreadyMember: "This person is already a member of the organization.",
  notFound: "Invitation not found.",
  revoked: "This invitation was revoked. Send a new one.",
  accepted: "This invitation was already accepted.",
} as const;

const toItem = (row: InvitationRow, invitedByName: string | null, now: Date): InvitationItem => ({
  id: row.id as InvitationId,
  email: row.email,
  role: row.role as OrgInvitationRole,
  status: displayStatus(row, now),
  invitedByName,
  createdAt: row.createdAt.toISOString(),
  expiresAt: row.expiresAt.toISOString(),
});

@Injectable()
export class InvitationsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly invitations: InvitationsRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    private readonly config: ConfigService,
  ) {}

  /** `org.manage` (Owner, Admin): Permission-Catalogue #2, ADR-027 rule 2. */
  private assertCanManage(ctx: CallContext): Promise<unknown> {
    return this.permissions.assertCan(ctx, "org.manage", {
      type: "organization",
      id: ctx.organizationId,
      organizationId: ctx.organizationId,
    });
  }

  /** Pending invitations, newest first. An expired one still shows, so it can be resent. */
  async list(ctx: CallContext): Promise<Result<ReadonlyArray<InvitationItem>>> {
    await this.assertCanManage(ctx);
    const now = new Date();
    const rows = await this.database.withTransaction((tx) =>
      this.invitations.listPendingInTx(tx, ctx),
    );
    return ok(rows.map((row) => toItem(row, row.invitedByName, now)));
  }

  /**
   * Re-inviting the same e-mail replaces the pending invitation: the old one becomes Revoked
   * (by the system) and its links stop working (ADR-027 rule 2.5).
   */
  async create(ctx: CallContext, input: CreateInvitationInput): Promise<Result<IssuedInvitation>> {
    await this.assertCanManage(ctx);
    try {
      return await this.createOnce(ctx, input);
    } catch (error) {
      // Two re-invites at once can both miss the other's new row and hit the one-pending-per-
      // e-mail index (ADR-027 rule 2.5). The loser starts again and now finds the winner's
      // invitation, which it replaces. Any other failure is not ours to hide.
      if (!isPendingEmailConflict(error)) throw error;
      return this.createOnce(ctx, input);
    }
  }

  private async createOnce(
    ctx: CallContext,
    input: CreateInvitationInput,
  ): Promise<Result<IssuedInvitation>> {
    const email = normalizeEmail(input.email);
    if (!isPlausibleEmail(email)) {
      return fail("invalidInput", "PLATFORM_VALIDATION_FAILED", MESSAGES.emailInvalid);
    }
    const inviterId = actorUserId(ctx);
    const now = new Date();
    const token = newToken();

    return this.database.withTransaction(async (tx): Promise<Result<IssuedInvitation>> => {
      // ASSUMPTION: an existing member is refused as a field error on `email`, with no new error
      // code (Error-Codes is fixed, R4). If the owners add a dedicated code, change only this line.
      if (await this.invitations.isOrgMemberByEmailInTx(tx, ctx, email)) {
        return fail("invalidInput", "PLATFORM_VALIDATION_FAILED", MESSAGES.alreadyMember);
      }
      const previous = await this.invitations.findPendingByEmailForUpdateInTx(tx, ctx, email);
      if (previous) {
        const previousId = previous.id as InvitationId;
        await this.invitations.revokeInTx(tx, ctx, previousId, null, now);
        await this.audit.recordInTx(tx, ctx, {
          action: "m5.invitation.revoked",
          resource: { type: "invitation", id: previousId },
          organizationId: ctx.organizationId,
          details: { invitationId: previousId, cause: "replaced" },
          detailsSchemaVersion: 1,
        });
      }
      const row = await this.invitations.insertInTx(tx, ctx, {
        email,
        role: input.role,
        invitedByUserId: inviterId,
        expiresAt: invitationExpiry(now),
      });
      const id = row.id as InvitationId;
      await this.invitations.insertTokenInTx(
        tx,
        id,
        "link",
        hashInvitationToken(token),
        row.expiresAt,
      );
      await this.audit.recordInTx(tx, ctx, {
        action: "m5.invitation.sent",
        resource: { type: "invitation", id },
        organizationId: ctx.organizationId,
        details: {
          invitationId: id,
          scope: "organization",
          email,
          role: input.role,
          ...(previous ? { replacedInvitationId: previous.id as InvitationId } : {}),
        },
        detailsSchemaVersion: 1,
      });
      await this.enqueueEmail(tx, ctx, id);
      return ok({ invitation: toItem(row, null, now), link: this.linkFor(token) });
    });
  }

  /** A new link and a new 7 days; the old links stop working (ADR-027 rule 2.6, P1). */
  async resend(ctx: CallContext, id: InvitationId): Promise<Result<IssuedInvitation>> {
    await this.assertCanManage(ctx);
    const now = new Date();
    const token = newToken();

    return this.database.withTransaction(async (tx): Promise<Result<IssuedInvitation>> => {
      const row = await this.invitations.findForUpdateInTx(tx, ctx, id);
      if (!row) return fail("notFound", "M5_INVITATION_NOT_FOUND", MESSAGES.notFound);
      if (row.status === "accepted") {
        return fail("conflict", "M5_INVITATION_ALREADY_ACCEPTED", MESSAGES.accepted);
      }
      if (row.status === "revoked") {
        return fail("conflict", "M5_INVITATION_REVOKED", MESSAGES.revoked);
      }
      // Pending, including one that has expired: resending is how it comes back to life.
      const expiresAt = invitationExpiry(now);
      await this.invitations.setExpiryInTx(tx, ctx, id, expiresAt, now);
      await this.invitations.voidTokensInTx(tx, id, now);
      await this.invitations.insertTokenInTx(tx, id, "link", hashInvitationToken(token), expiresAt);
      await this.audit.recordInTx(tx, ctx, {
        action: "m5.invitation.resent",
        resource: { type: "invitation", id },
        organizationId: ctx.organizationId,
        details: { invitationId: id, newExpiresAt: expiresAt.toISOString() as IsoUtcString },
        detailsSchemaVersion: 1,
      });
      await this.enqueueEmail(tx, ctx, id);
      return ok({
        invitation: toItem({ ...row, expiresAt }, null, now),
        link: this.linkFor(token),
      });
    });
  }

  /** Revoking an already revoked invitation is a no-op, so a repeated click is safe. */
  async revoke(ctx: CallContext, id: InvitationId): Promise<Result<null>> {
    await this.assertCanManage(ctx);
    const now = new Date();
    return this.database.withTransaction(async (tx): Promise<Result<null>> => {
      const row = await this.invitations.findForUpdateInTx(tx, ctx, id);
      if (!row) return fail("notFound", "M5_INVITATION_NOT_FOUND", MESSAGES.notFound);
      if (row.status === "accepted") {
        return fail("conflict", "M5_INVITATION_ALREADY_ACCEPTED", MESSAGES.accepted);
      }
      if (row.status === "revoked") return ok(null);
      await this.invitations.revokeInTx(tx, ctx, id, actorUserId(ctx), now);
      await this.audit.recordInTx(tx, ctx, {
        action: "m5.invitation.revoked",
        resource: { type: "invitation", id },
        organizationId: ctx.organizationId,
        details: { invitationId: id, cause: "user" },
        detailsSchemaVersion: 1,
      });
      return ok(null);
    });
  }

  /** Same transaction as the change (R11). The job makes its own token and sends the e-mail. */
  private async enqueueEmail(tx: Tx, ctx: CallContext, id: InvitationId): Promise<void> {
    await this.queue.sendInTx(tx, "m5.send-email", {
      v: 1,
      correlationId: ctx.correlationId,
      // ASSUMPTION: the actor is the system component `m5.email`, the one component
      // Permission-Catalogue allows for `system.email.send` (Jobs-and-Events §2).
      actor: { kind: "system", component: "m5.email" },
      orgId: ctx.organizationId,
      emailKind: "invitation",
      subjectId: id,
      requestId: randomUUID() as Uuid,
    });
  }

  private linkFor(token: string): string {
    return emailLink(this.config.getOrThrow<string>("CHAINOPS_PUBLIC_URL"), "invitation", token);
  }
}

/** The database's refusal of a second pending invitation, however deep the driver wraps it. */
function isPendingEmailConflict(error: unknown): boolean {
  let cause: unknown = error;
  while (cause instanceof Error) {
    const { code, constraint } = cause as { code?: string; constraint?: string };
    if (code === "23505" && constraint === "invitations_pending_org_email_key") return true;
    cause = cause.cause;
  }
  return false;
}

function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Routes always run as a signed-in user (BE-20); a system actor cannot manage invitations. */
function actorUserId(ctx: CallContext): UserId {
  if (ctx.actor.kind !== "user") throw new Error("invitations need a user actor");
  return ctx.actor.userId;
}
