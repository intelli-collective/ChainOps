// Password reset (M5.2.F03, ADR-019 rule 6, #166): ask for a link, then set a new password with it.
// The token itself is made by the `m5.send-email` job, so no request ever holds it (rule 7.2).
import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { type CorrelationId, m1, type Result, type Uuid } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { meetsPasswordPolicy, normalizeEmail } from "../domain/sign-up.rules.js";
import { PasswordResetTokensRepository } from "../infra/password-reset-tokens.repository.js";
import { SessionsRepository } from "../infra/sessions.repository.js";
import { UsersRepository } from "../infra/users.repository.js";
import { NO_ORGANIZATION } from "./email-verification.service.js";
import { hashPassword } from "./password-hashing.js";
import { hashEmailToken } from "./send-email.service.js";

/**
 * ADR-019 rule 6.3 asks for a per-email limit but gives no number. ASSUMPTION: one e-mail per
 * account per minute. If it is wrong, change only this constant.
 */
export const RESET_REQUEST_WINDOW_MS = 60_000;

/** Error-Codes.md `M5_RESET_TOKEN_INVALID` and `M5_PASSWORD_POLICY_FAILED`. */
const MESSAGES = {
  invalidToken: "This reset link is not valid any more. Request a new one.",
  passwordPolicy: "Use 8–128 characters with at least one number and one symbol.",
} as const;

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly database: DatabaseService,
    private readonly users: UsersRepository,
    private readonly tokens: PasswordResetTokensRepository,
    private readonly sessions: SessionsRepository,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
  ) {}

  /**
   * Queues the reset e-mail when the account exists, in one transaction (R11). The caller answers
   * the same way either way (rule 6.3). A second request inside the window sends nothing.
   * ASSUMPTION: no audit event (Jobs-and-Events: password reset is in the security log only).
   */
  async request(email: string): Promise<void> {
    const now = new Date();
    await this.database.withTransaction(async (tx) => {
      const userId = await this.users.findIdByEmail(tx, normalizeEmail(email));
      if (userId === undefined) return;
      const since = new Date(now.getTime() - RESET_REQUEST_WINDOW_MS);
      if (await this.tokens.hasCreatedSinceInTx(tx, userId, since)) return;
      await this.queue.sendInTx(tx, "m5.send-email", {
        v: 1,
        correlationId: randomUUID() as CorrelationId,
        // ASSUMPTION: as for verification, the one component allowed to send e-mail (see there).
        actor: { kind: "system", component: "m5.email" },
        orgId: NO_ORGANIZATION,
        emailKind: "password_reset",
        subjectId: userId,
        requestId: randomUUID() as Uuid,
      });
    });
  }

  /**
   * Uses the token, stores the new password hash and deletes every session of the account, in
   * one transaction (rules 6.1, 6.2). Needs no session. The policy is checked before the token is
   * touched, so a weak password does not burn the link.
   */
  async confirm(token: string, newPassword: string): Promise<Result<null>> {
    if (!meetsPasswordPolicy(newPassword)) {
      return fail("invalidInput", "M5_PASSWORD_POLICY_FAILED", MESSAGES.passwordPolicy);
    }
    const now = new Date();
    const tokenHash = hashEmailToken(token);
    const invalid = (): Result<never> =>
      fail("invalidInput", "M5_RESET_TOKEN_INVALID", MESSAGES.invalidToken);
    // R166-02: an anonymous caller must not make the server hash for a link that cannot work.
    // Only a read; the transaction below still decides.
    const live = await this.database.withTransaction((tx) =>
      this.tokens.isLiveInTx(tx, tokenHash, now),
    );
    if (!live) return invalid();
    // Hashed outside the transaction: argon2 is slow and must not hold row locks.
    const passwordHash = await hashPassword(newPassword);
    return this.database.withTransaction(async (tx): Promise<Result<null>> => {
      const owner = await this.tokens.findUserIdInTx(tx, tokenHash);
      if (owner === undefined) return invalid();
      // Account row first, then token rows: the send-email job locks in this order (no deadlock).
      await this.users.lockProfileInTx(tx, owner);
      const userId = await this.tokens.consumeInTx(tx, tokenHash, now);
      if (userId === undefined) return invalid();
      await this.users.updatePasswordHash(tx, userId, passwordHash);
      // ASSUMPTION: a reset also ends a sign-in lockout; the person proved they own the mailbox.
      await this.users.clearFailedSignIns(tx, userId);
      await this.sessions.deleteByUser(tx, userId);
      return ok(null);
    });
  }
}
