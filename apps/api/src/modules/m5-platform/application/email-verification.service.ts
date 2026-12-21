// E-mail verification (M5.2.F01, ADR-019 rules 7.2 and 9.3, #165): queue the verification e-mail,
// accept the link's token, and send a new link. The token itself is made by the `m5.send-email`
// job, so no request ever holds it.
import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  type CorrelationId,
  m1,
  type OrganizationId,
  type Result,
  type UserId,
  type Uuid,
} from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { EmailVerificationTokensRepository } from "../infra/email-verification-tokens.repository.js";
import { UsersRepository } from "../infra/users.repository.js";
import { hashEmailToken } from "./send-email.service.js";

export type EmailVerificationMode = "required" | "optional" | "off";

/**
 * ASSUMPTION: every job envelope needs an `orgId`, but an account that was just created has no
 * organization. The all-zero UUID means "no organization"; `system.email.send` does not look the
 * organization up. If the lead makes `orgId` optional in packages/contracts, drop this value.
 */
export const NO_ORGANIZATION = "00000000-0000-0000-0000-000000000000" as OrganizationId;

/** Error-Codes.md `M5_VERIFICATION_TOKEN_INVALID`: unknown, used, replaced or expired. */
const INVALID_TOKEN_MESSAGE = "This verification link is not valid any more.";

/** `queued`: a new link is on its way. `not_needed`: verified already. `off`: not used here. */
export interface ResendOutcome {
  readonly status: "queued" | "not_needed" | "off";
}

@Injectable()
export class EmailVerificationService {
  private readonly mode: EmailVerificationMode;

  constructor(
    private readonly database: DatabaseService,
    private readonly users: UsersRepository,
    private readonly tokens: EmailVerificationTokensRepository,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    config: ConfigService,
  ) {
    this.mode = config.getOrThrow<EmailVerificationMode>("CHAINOPS_EMAIL_VERIFICATION");
  }

  /** Queues the e-mail in the caller's transaction (R11). Does nothing when verification is off. */
  async requestInTx(tx: Tx, userId: UserId): Promise<void> {
    if (this.mode === "off") return;
    await this.queue.sendInTx(tx, "m5.send-email", {
      v: 1,
      correlationId: randomUUID() as CorrelationId,
      // ASSUMPTION: as for invitations, the actor is the one component allowed to send e-mail.
      actor: { kind: "system", component: "m5.email" },
      orgId: NO_ORGANIZATION,
      emailKind: "email_verification",
      subjectId: userId,
      requestId: randomUUID() as Uuid,
    });
  }

  /** The older link stops working when the job makes the new token (ADR-019 rule 7.2). */
  async resend(userId: UserId): Promise<ResendOutcome> {
    if (this.mode === "off") return { status: "off" };
    return this.database.withTransaction(async (tx): Promise<ResendOutcome> => {
      const account = await this.users.findProfile(tx, userId);
      if (!account || account.emailVerifiedAt !== null) return { status: "not_needed" };
      await this.requestInTx(tx, userId);
      return { status: "queued" };
    });
  }

  /**
   * Uses the token and marks the account verified, in one transaction. Needs no session: the link
   * may be opened in another browser. No audit event, because Jobs-and-Events lists none.
   */
  async verify(token: string): Promise<Result<null>> {
    const now = new Date();
    const tokenHash = hashEmailToken(token);
    const invalid = (): Result<never> =>
      fail("invalidInput", "M5_VERIFICATION_TOKEN_INVALID", INVALID_TOKEN_MESSAGE);
    return this.database.withTransaction(async (tx): Promise<Result<null>> => {
      const owner = await this.tokens.findUserIdInTx(tx, tokenHash);
      if (owner === undefined) return invalid();
      // Account row first, then token rows: the send-email job locks in this order, so a click
      // while a new link is being made waits for it instead of deadlocking.
      await this.users.lockProfileInTx(tx, owner);
      const userId = await this.tokens.consumeInTx(tx, tokenHash, now);
      if (userId === undefined) return invalid();
      await this.users.markEmailVerifiedInTx(tx, userId, now);
      return ok(null);
    });
  }
}
