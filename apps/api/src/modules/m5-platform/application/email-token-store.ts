// Where the `m5.send-email` job keeps the hash of the token it creates (ADR-019 rule 7.2).
// One store per e-mail kind, each over its own M5-private table: `password_reset_tokens`
// (T-M5-022), `email_verification_tokens` (T-M5-021) and the invitation's e-mail token
// (invitations ticket, ADR-019 rule 9.4). Those tickets add their store to EMAIL_TOKEN_STORES.
import type { Tx } from "../../../platform/db/database.service.js";
import type { EmailKind, EmailRecipient } from "../domain/email-templates.js";

export interface EmailTokenSubject {
  readonly recipient: EmailRecipient;
  /** When the new token stops working: 30 min reset, 24 h verification, invitation expiry. */
  readonly expiresAt: Date;
}

export interface EmailTokenStore {
  readonly kind: EmailKind;
  /**
   * Reads the subject (UserId or InvitationId) inside the job's transaction. Returns null when
   * nothing should be sent any more: the user or invitation is gone, the e-mail is already
   * verified, the invitation was accepted, revoked or expired.
   */
  prepareInTx(tx: Tx, subjectId: string, now: Date): Promise<EmailTokenSubject | null>;
  /**
   * Voids every earlier unused e-mail token of the subject, then stores the new SHA-256 hash.
   * A retry of the job calls this again, so only the newest e-mail link works (rule 7.2).
   * An invitation's copyable-link token (rule 9.4) is not an e-mail token and stays valid.
   */
  issueInTx(tx: Tx, subjectId: string, tokenHash: string, expiresAt: Date): Promise<void>;
}

export const EMAIL_TOKEN_STORES = Symbol("m5.EmailTokenStores");
