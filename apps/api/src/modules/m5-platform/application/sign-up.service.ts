// Create an account (M5.2.F01, FR-M5-002/023/024/025, ADR-019 rules 4 and 8.1).
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Result } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { invitationRefusal } from "../domain/invitation.rules.js";
import { meetsPasswordPolicy, normalizeEmail } from "../domain/sign-up.rules.js";
import { InvitationsRepository } from "../infra/invitations.repository.js";
import { type CreatedUser, UsersRepository } from "../infra/users.repository.js";
import { EmailVerificationService } from "./email-verification.service.js";
import { hashInvitationToken } from "./invitation-token.js";
import { hashPassword } from "./password-hashing.js";

export type SignUpMode = "open" | "invite" | "closed";

export interface SignUpInput {
  readonly fullName: string;
  readonly email: string;
  /** Plain text: hashed here and dropped. Never log it or pass it on. */
  readonly password: string;
  /** FR-M5-023: the request schema accepts only `true`. */
  readonly termsAccepted: true;
  /** The token of the invitation link; only read in `invite` mode. Never log it. */
  readonly invitationToken?: string | undefined;
}

/** Display texts from Error-Codes.md (M5 rows). */
const MESSAGES = {
  closed: "Sign-up is closed on this instance.",
  inviteRequired: "You need an invitation to create an account here.",
  passwordPolicy: "Use 8–128 characters with at least one number and one symbol.",
  emailMismatch: "Sign in with the e-mail address this invitation was sent to.",
  emailTaken: "An account with this e-mail exists. Sign in or reset your password.",
} as const;

@Injectable()
export class SignUpService {
  private readonly mode: SignUpMode;

  constructor(
    private readonly database: DatabaseService,
    private readonly users: UsersRepository,
    private readonly invitations: InvitationsRepository,
    private readonly verification: EmailVerificationService,
    config: ConfigService,
  ) {
    this.mode = config.getOrThrow<SignUpMode>("CHAINOPS_SIGNUP_MODE");
  }

  /** What the sign-up screen may show before anyone types: the configured mode, nothing else. */
  signUpMode(): SignUpMode {
    return this.mode;
  }

  /**
   * Creates the account and returns its public identity; the hash never leaves this method.
   * ASSUMPTION: no session is created here. ADR-019 rule 1.5 creates sessions at sign-in, and
   * M5.2.F01 leaves "session creation" open (FINAL-IMPLEMENTATION-READINESS); the client signs
   * in next. ASSUMPTION: no audit event, because Jobs-and-Events lists no sign-up action.
   */
  async signUp(input: SignUpInput): Promise<Result<CreatedUser>> {
    if (this.mode === "closed") return fail("denied", "M5_SIGNUP_CLOSED", MESSAGES.closed);
    if (this.mode === "invite") {
      const refused = await this.refuseWithoutInvitation(input);
      if (refused) return refused;
    }
    // Checked before hashing: the 128-character cap bounds the hashing cost (ADR-019 r4.2).
    if (!meetsPasswordPolicy(input.password)) {
      return fail("invalidInput", "M5_PASSWORD_POLICY_FAILED", MESSAGES.passwordPolicy);
    }
    const passwordHash = await hashPassword(input.password);
    // The account and its verification e-mail job commit together (R11).
    const created = await this.database.withTransaction(async (tx) => {
      const user = await this.users.insert(tx, {
        fullName: input.fullName.trim(),
        email: normalizeEmail(input.email),
        passwordHash,
        termsAcceptedAt: new Date(),
      });
      if (user !== "email_taken") await this.verification.requestInTx(tx, user.id);
      return user;
    });
    if (created === "email_taken") {
      return fail("conflict", "M5_EMAIL_ALREADY_REGISTERED", MESSAGES.emailTaken);
    }
    return ok(created);
  }

  /**
   * ADR-019 rule 8.1: in `invite` mode only a person holding a usable invitation gets an
   * account. ASSUMPTION: the account e-mail must be the invited one, so one link cannot open
   * accounts for other addresses. The invitation stays pending until it is accepted.
   */
  private async refuseWithoutInvitation(
    input: SignUpInput,
  ): Promise<Result<CreatedUser> | undefined> {
    const token = input.invitationToken;
    const found = token
      ? await this.database.withTransaction((tx) =>
          this.invitations.findByTokenHashInTx(tx, hashInvitationToken(token)),
        )
      : undefined;
    if (
      !found ||
      found.organizationDeletedAt !== null ||
      invitationRefusal(found.invitation, found.token, new Date()) !== undefined
    ) {
      return fail("denied", "M5_SIGNUP_INVITE_REQUIRED", MESSAGES.inviteRequired);
    }
    if (found.invitation.email !== normalizeEmail(input.email)) {
      return fail("denied", "M5_INVITATION_EMAIL_MISMATCH", MESSAGES.emailMismatch);
    }
    return undefined;
  }
}
