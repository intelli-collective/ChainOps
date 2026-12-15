// The invitation's e-mail token store for the `m5.send-email` job (ADR-019 rules 7.2 and 9.4).
// The job makes the token; this store reads who to write to and keeps only the newest e-mail
// token alive. The copyable-link token (kind `link`) is not touched: it stays valid.
import { Injectable } from "@nestjs/common";
import type { InvitationId } from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import type { EmailTokenStore, EmailTokenSubject } from "../application/email-token-store.js";
import type { EmailKind } from "../domain/email-templates.js";
import { displayStatus } from "../domain/invitation.rules.js";
import { InvitationsRepository } from "./invitations.repository.js";

@Injectable()
export class InvitationEmailTokenStore implements EmailTokenStore {
  readonly kind: EmailKind = "invitation";

  constructor(private readonly invitations: InvitationsRepository) {}

  async prepareInTx(tx: Tx, subjectId: string, now: Date): Promise<EmailTokenSubject | null> {
    const found = await this.invitations.findForEmailInTx(tx, subjectId as InvitationId);
    // Gone, accepted, revoked or expired: nothing to send any more (EmailTokenStore contract).
    if (!found || displayStatus(found.invitation, now) !== "pending") return null;
    return {
      recipient: { email: found.invitation.email, scopeName: found.organizationName },
      expiresAt: found.invitation.expiresAt,
    };
  }

  async issueInTx(tx: Tx, subjectId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    const invitationId = subjectId as InvitationId;
    // A retry makes a fresh token and voids the previous e-mail token (ADR-019 rule 7.2).
    await this.invitations.voidTokensInTx(tx, invitationId, new Date(), "email");
    await this.invitations.insertTokenInTx(tx, invitationId, "email", tokenHash, expiresAt);
  }
}
