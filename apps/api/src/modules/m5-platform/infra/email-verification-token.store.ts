// The verification e-mail's token store for the `m5.send-email` job (ADR-019 rules 7.2 and 9.3).
// The job makes the token; this store reads who to write to and keeps only the newest token alive.
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import type { EmailTokenStore, EmailTokenSubject } from "../application/email-token-store.js";
import type { EmailKind } from "../domain/email-templates.js";
import { EmailVerificationTokensRepository } from "./email-verification-tokens.repository.js";
import { UsersRepository } from "./users.repository.js";

/** ADR-019 rule 9.3 (PROPOSED). */
export const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class EmailVerificationTokenStore implements EmailTokenStore {
  readonly kind: EmailKind = "email_verification";

  constructor(
    private readonly users: UsersRepository,
    private readonly tokens: EmailVerificationTokensRepository,
  ) {}

  async prepareInTx(tx: Tx, subjectId: string, now: Date): Promise<EmailTokenSubject | null> {
    // Locks the account row, so two jobs for one user cannot both leave a live token.
    const account = await this.users.lockProfileInTx(tx, subjectId as UserId);
    // Gone or already verified: nothing to send any more (EmailTokenStore contract).
    if (!account || account.emailVerifiedAt !== null) return null;
    return {
      recipient: { email: account.email, name: account.fullName },
      expiresAt: new Date(now.getTime() + VERIFICATION_TOKEN_TTL_MS),
    };
  }

  async issueInTx(tx: Tx, subjectId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    const userId = subjectId as UserId;
    await this.tokens.invalidateOpenInTx(tx, userId, new Date());
    await this.tokens.insertInTx(tx, userId, tokenHash, expiresAt);
  }
}
