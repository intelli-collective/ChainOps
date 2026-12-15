// Idempotency key rows (Shared-Tables T-12, ADR-007 rule 12). Private to M5 (ADR-002 rule 5):
// only the idempotency interceptor reaches these rows, through IdempotencyService.
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import { and, eq, lte, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Tx } from "../../../platform/db/database.service.js";
import { idempotencyKeys } from "./tables/idempotency-keys.table.js";

/** The pool, or a transaction the caller owns (C-039 claims and completes inside the business one). */
type Executor = NodePgDatabase | Tx;

export type IdempotencyKeyRow = typeof idempotencyKeys.$inferSelect;
export type NewIdempotencyKeyRow = Omit<
  typeof idempotencyKeys.$inferInsert,
  "state" | "responseStatus" | "responseBody"
> & { createdAt: Date; expiresAt: Date };

@Injectable()
export class IdempotencyKeysRepository {
  /**
   * Inserts the row as `in_progress`, or takes over an expired row with the same key, in one
   * statement. Returns undefined when a live row already holds the key (read it with `find`).
   */
  async claim(db: Executor, row: NewIdempotencyKeyRow): Promise<IdempotencyKeyRow | undefined> {
    const fresh = {
      ...row,
      state: "in_progress" as const,
      responseStatus: null,
      responseBody: null,
    };
    const [claimed] = await db
      .insert(idempotencyKeys)
      .values(fresh)
      .onConflictDoUpdate({
        target: [idempotencyKeys.actorUserId, idempotencyKeys.key],
        set: {
          requestFingerprint: sql`excluded.request_fingerprint`,
          method: sql`excluded.method`,
          path: sql`excluded.path`,
          state: sql`excluded.state`,
          responseStatus: sql`excluded.response_status`,
          responseBody: sql`excluded.response_body`,
          createdAt: sql`excluded.created_at`,
          expiresAt: sql`excluded.expires_at`,
        },
        setWhere: sql`${idempotencyKeys.expiresAt} <= excluded.created_at`,
      })
      .returning();
    return claimed;
  }

  async find(
    db: Executor,
    actorUserId: UserId,
    key: string,
  ): Promise<IdempotencyKeyRow | undefined> {
    const [row] = await db
      .select()
      .from(idempotencyKeys)
      .where(and(eq(idempotencyKeys.actorUserId, actorUserId), eq(idempotencyKeys.key, key)));
    return row;
  }

  async complete(
    db: Executor,
    actorUserId: UserId,
    key: string,
    responseStatus: number,
    responseBody: unknown,
  ): Promise<void> {
    await db
      .update(idempotencyKeys)
      .set({ state: "completed", responseStatus, responseBody })
      .where(and(eq(idempotencyKeys.actorUserId, actorUserId), eq(idempotencyKeys.key, key)));
  }

  /** Deletes an `in_progress` row so the client can retry with the same key. */
  async release(db: NodePgDatabase, actorUserId: UserId, key: string): Promise<void> {
    await db
      .delete(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.actorUserId, actorUserId),
          eq(idempotencyKeys.key, key),
          eq(idempotencyKeys.state, "in_progress"),
        ),
      );
  }

  /**
   * Deletes every row whose 24-hour window has ended at `now` (ADR-007 rule 12; T-12). `claim`
   * already treats such a row as free, so removing it changes no request's outcome.
   * Returns the number of rows removed.
   */
  async deleteExpired(db: NodePgDatabase | Tx, now: Date): Promise<number> {
    const removed = await db
      .delete(idempotencyKeys)
      .where(lte(idempotencyKeys.expiresAt, now))
      .returning({ key: idempotencyKeys.key });
    return removed.length;
  }
}
