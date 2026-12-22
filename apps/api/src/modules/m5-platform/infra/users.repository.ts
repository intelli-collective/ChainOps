// Account rows for M5 identity (Shared-Tables T-01, ADR-019). Private to M5 (ADR-002 rule 5).
// `password_hash` never leaves this module: inserts return the public columns only.
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Tx } from "../../../platform/db/database.service.js";
import { users } from "./tables/users.table.js";

export type UsersExecutor = NodePgDatabase | Tx;

export interface NewUser {
  readonly fullName: string;
  /** Already normalized (T-01); the `users_email_check` constraint refuses anything else. */
  readonly email: string;
  readonly passwordHash: string;
  readonly termsAcceptedAt: Date;
}

export interface CreatedUser {
  readonly id: UserId;
  readonly fullName: string;
  readonly email: string;
}

/** Sign-in needs the hash and the backoff columns; this type never leaves M5's application layer. */
export interface SignInCredentials {
  readonly id: UserId;
  readonly passwordHash: string;
  readonly failedLoginCount: number;
  readonly lockedUntil: Date | null;
}

/** The signed-in user's own account, for GET /auth/me. No hash, no backoff columns. */
export interface AccountProfile extends CreatedUser {
  readonly emailVerifiedAt: Date | null;
}

const UNIQUE_VIOLATION = "23505";
const EMAIL_UNIQUE_KEY = "users_email_key";

interface PgErrorFields {
  readonly code?: unknown;
  readonly constraint?: unknown;
}

/** The PostgreSQL error inside a Drizzle error (Drizzle wraps it as `cause`). */
function pgErrorOf(error: unknown): PgErrorFields | undefined {
  let current: unknown = error;
  for (let depth = 0; current instanceof Error && depth < 5; depth++) {
    if (typeof (current as PgErrorFields).code === "string") return current as PgErrorFields;
    current = current.cause;
  }
  return undefined;
}

@Injectable()
export class UsersRepository {
  /**
   * Inserts the account, or returns "email_taken" when the normalized e-mail exists (T-01 unique
   * key; also covers two sign-ups racing for the same e-mail).
   * Any other failure is re-thrown **without** the original error: Drizzle's message lists the
   * query parameters and PostgreSQL's `detail` can echo the row, both including the password
   * hash, and the problem filter logs unexpected errors (ADR-019 security notes, LOG-05).
   */
  async insert(db: UsersExecutor, user: NewUser): Promise<CreatedUser | "email_taken"> {
    try {
      const [row] = await db
        .insert(users)
        .values(user)
        .returning({ id: users.id, fullName: users.fullName, email: users.email });
      if (!row) throw new Error("users insert returned no row");
      return { id: row.id as UserId, fullName: row.fullName, email: row.email };
    } catch (error) {
      const pg = pgErrorOf(error);
      if (pg?.code === UNIQUE_VIOLATION && pg.constraint === EMAIL_UNIQUE_KEY) return "email_taken";
      const code = typeof pg?.code === "string" ? pg.code : "unknown";
      const constraint = typeof pg?.constraint === "string" ? ` (${pg.constraint})` : "";
      // eslint-disable-next-line preserve-caught-error -- the cause would carry the password hash
      throw new Error(`users insert failed: ${code}${constraint}`);
    }
  }

  /** Sign-in lookup by the normalized e-mail (T-01). Undefined when no account has it. */
  async findSignInCredentials(
    db: UsersExecutor,
    email: string,
  ): Promise<SignInCredentials | undefined> {
    const [row] = await db
      .select({
        id: users.id,
        passwordHash: users.passwordHash,
        failedLoginCount: users.failedLoginCount,
        lockedUntil: users.lockedUntil,
      })
      .from(users)
      .where(eq(users.email, email));
    return row ? { ...row, id: row.id as UserId } : undefined;
  }

  /** The account's id for a normalized e-mail (T-01), or undefined. Used by password reset. */
  async findIdByEmail(db: UsersExecutor, email: string): Promise<UserId | undefined> {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
    return row ? (row.id as UserId) : undefined;
  }

  async findProfile(db: UsersExecutor, id: UserId): Promise<AccountProfile | undefined> {
    const [row] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(eq(users.id, id));
    return row ? { ...row, id: row.id as UserId } : undefined;
  }

  /** The account row, locked until the transaction ends. */
  async lockProfileInTx(tx: Tx, id: UserId): Promise<AccountProfile | undefined> {
    const [row] = await tx
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(users)
      .where(eq(users.id, id))
      .for("no key update");
    return row ? { ...row, id: row.id as UserId } : undefined;
  }

  /** ADR-019 rule 9.3. An account that is already verified keeps its first time. */
  async markEmailVerifiedInTx(tx: Tx, id: UserId, at: Date): Promise<void> {
    await tx
      .update(users)
      .set({ emailVerifiedAt: at, updatedAt: at })
      .where(and(eq(users.id, id), isNull(users.emailVerifiedAt)));
  }

  /**
   * Adds one failure in a single statement, so two wrong attempts at the same moment both count
   * (ADR-019 rule 5.2). Returns the new count, or undefined when the account is gone.
   */
  async incrementFailedSignIns(db: UsersExecutor, id: UserId): Promise<number | undefined> {
    const [row] = await db
      .update(users)
      .set({ failedLoginCount: sql`${users.failedLoginCount} + 1`, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({ failedLoginCount: users.failedLoginCount });
    return row?.failedLoginCount;
  }

  async setLockedUntil(db: UsersExecutor, id: UserId, lockedUntil: Date): Promise<void> {
    await db.update(users).set({ lockedUntil, updatedAt: new Date() }).where(eq(users.id, id));
  }

  /** After a correct password: the streak ends and any past lock is cleared. */
  async clearFailedSignIns(db: UsersExecutor, id: UserId): Promise<void> {
    await db
      .update(users)
      .set({ failedLoginCount: 0, lockedUntil: null, updatedAt: new Date() })
      .where(eq(users.id, id));
  }

  /**
   * Stores a re-made hash (ADR-019 rule 4.3). Like `insert`, a failure is re-thrown without the
   * original error, whose message would list the new hash (LOG-05).
   */
  async updatePasswordHash(db: UsersExecutor, id: UserId, passwordHash: string): Promise<void> {
    try {
      await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, id));
    } catch (error) {
      const pg = pgErrorOf(error);
      const code = typeof pg?.code === "string" ? pg.code : "unknown";
      // eslint-disable-next-line preserve-caught-error -- the cause would carry the password hash
      throw new Error(`users password update failed: ${code}`);
    }
  }
}
