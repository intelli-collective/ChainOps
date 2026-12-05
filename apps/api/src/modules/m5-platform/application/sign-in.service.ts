// Sign in, sign out and "who am I" (M5.2.F02, FR-M5-003/026/027, ADR-019 rules 1.5, 4.3, 5).
import { Injectable } from "@nestjs/common";
import type { Result, UserId } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { isLocked, lockoutDurationMs } from "../domain/sign-in.rules.js";
import { normalizeEmail } from "../domain/sign-up.rules.js";
import {
  type AccountProfile,
  type CreatedUser,
  UsersRepository,
} from "../infra/users.repository.js";
import {
  decoyPasswordHash,
  hashPassword,
  needsRehash,
  verifyPassword,
} from "./password-hashing.js";
import { type NewSession, type SessionOrigin, SessionService } from "./session.service.js";

export interface SignInInput {
  readonly email: string;
  /** Plain text: verified here and dropped. Never log it or pass it on. */
  readonly password: string;
}

export interface SignedIn {
  readonly user: CreatedUser;
  /** Its token goes into the cookie only. */
  readonly session: NewSession;
}

/** Error-Codes.md `M5_WRONG_CREDENTIALS`: always exactly this text (ADR-019 rule 5.3). */
export const WRONG_CREDENTIALS_MESSAGE = "Wrong email or password.";

@Injectable()
export class SignInService {
  constructor(
    private readonly database: DatabaseService,
    private readonly users: UsersRepository,
    private readonly sessions: SessionService,
  ) {}

  /**
   * One answer for every refusal: unknown e-mail, wrong password and a locked account all return
   * `M5_WRONG_CREDENTIALS`, and each costs one argon2 run, so neither the body nor the timing
   * tells them apart (ADR-019 rule 5.3).
   * ASSUMPTION: an attempt during the lock is not checked against the real hash and does not add
   * a failure, so the lock cannot be stretched by guessing and a correct password waits it out.
   * ASSUMPTION: no audit event; Jobs-and-Events lists no sign-in action and AC M5.2.F02 says none
   * is required.
   */
  async signIn(input: SignInInput, origin: SessionOrigin = {}): Promise<Result<SignedIn>> {
    const now = new Date();
    const account = await this.users.findSignInCredentials(
      this.database.db,
      normalizeEmail(input.email),
    );
    const checkable = account !== undefined && !isLocked(account.lockedUntil, now);
    const hashToCheck = checkable ? account.passwordHash : await decoyPasswordHash();
    const matches = await verifyPassword(hashToCheck, input.password);
    if (!checkable) return this.wrongCredentials();
    if (!matches) {
      await this.recordFailure(account.id, now);
      return this.wrongCredentials();
    }

    const signedIn = await this.database.withTransaction(async (tx) => {
      // ADR-019 rule 5.2 writes the counter only on failure; a success clears a streak if one
      // exists, which is a write only after earlier failures.
      if (account.failedLoginCount > 0 || account.lockedUntil !== null) {
        await this.users.clearFailedSignIns(tx, account.id);
      }
      const session = await this.sessions.createInTx(tx, account.id, origin);
      return session;
    });
    // ASSUMPTION: re-hashing happens after the session commits and outside the transaction, so a
    // slow argon2 run holds no row lock (BE-12). If it fails, the old hash still works and the
    // next sign-in tries again.
    if (needsRehash(account.passwordHash)) {
      await this.users.updatePasswordHash(
        this.database.db,
        account.id,
        await hashPassword(input.password),
      );
    }
    const profile = await this.users.findProfile(this.database.db, account.id);
    if (!profile) return this.wrongCredentials();
    return ok({ user: publicIdentity(profile), session: signedIn });
  }

  /** Sign-out deletes the session row (ADR-019 rule 1.5). Always succeeds. */
  async signOut(token: string | undefined): Promise<void> {
    await this.sessions.revokeByToken(token);
  }

  /**
   * The signed-in user's own account. Only identity: no organizations or projects, so signing
   * in alone exposes no tenant data (AC M5.2.F02).
   */
  async me(userId: UserId): Promise<AccountProfile | undefined> {
    return this.users.findProfile(this.database.db, userId);
  }

  private async recordFailure(userId: UserId, now: Date): Promise<void> {
    const count = await this.users.incrementFailedSignIns(this.database.db, userId);
    if (count === undefined) return;
    const waitMs = lockoutDurationMs(count);
    if (waitMs > 0) {
      await this.users.setLockedUntil(this.database.db, userId, new Date(now.getTime() + waitMs));
    }
  }

  private wrongCredentials(): Result<never> {
    return fail("denied", "M5_WRONG_CREDENTIALS", WRONG_CREDENTIALS_MESSAGE);
  }
}

function publicIdentity(profile: AccountProfile): CreatedUser {
  return { id: profile.id, fullName: profile.fullName, email: profile.email };
}
