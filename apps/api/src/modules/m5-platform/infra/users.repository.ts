// Account rows for M5 identity (Shared-Tables T-01, ADR-019). Private to M5 (ADR-002 rule 5).
// `password_hash` never leaves this module: inserts return the public columns only.
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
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
}
