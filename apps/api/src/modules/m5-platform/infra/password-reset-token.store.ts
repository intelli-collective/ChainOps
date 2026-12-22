// The reset e-mail's token store for the `m5.send-email` job (ADR-019 rules 6.1 and 7.2).
// The job makes the token; this store reads who to write to and keeps only the newest token alive.
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import type { EmailTokenStore, EmailTokenSubject } from "../application/email-token-store.js";
import type { EmailKind } from "../domain/email-templates.js";
import { PasswordResetTokensRepository } from "./password-reset-tokens.repository.js";
import { UsersRepository } from "./users.repository.js";

/** ADR-019 rule 6.1 (PROPOSED: the spec says only "time-limited"). */
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

@Injectable()
export class PasswordResetTokenStore implements EmailTokenStore {
  readonly kind: EmailKind = "password_reset";

  constructor(
    private readonly users: UsersRepository,
    private readonly tokens: PasswordResetTokensRepository,
  ) {}

  async prepareInTx(tx: Tx, subjectId: string, now: Date): Promise<EmailTokenSubject | null> {
    // Locks the account row, so two jobs for one user cannot both leave a live token, and a
    // confirm in flight finishes first.
    const account = await this.users.lockProfileInTx(tx, subjectId as UserId);
    if (!account) return null;
    return {
      recipient: { email: account.email, name: account.fullName },
      expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
    };
  }

  async issueInTx(tx: Tx, subjectId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    const userId = subjectId as UserId;
    await this.tokens.invalidateOpenInTx(tx, userId, new Date());
    await this.tokens.insertInTx(tx, userId, tokenHash, expiresAt);
  }
}
