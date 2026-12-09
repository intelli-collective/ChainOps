// Session rows for the M5 session service (Shared-Tables T-02, ADR-019 rule 1). Private to M5
// (ADR-002 rule 5): other modules get the signed-in user from the request context only.
// Rows hold the token's hash, never the token.
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import { and, eq, lte, ne, or } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Tx } from "../../../platform/db/database.service.js";
import { sessions } from "./tables/sessions.table.js";

/** The pool client for a single statement, or a transaction. */
export type SessionsExecutor = NodePgDatabase | Tx;

export type SessionRow = typeof sessions.$inferSelect;
export type NewSessionRow = typeof sessions.$inferInsert;

@Injectable()
export class SessionsRepository {
  async insert(db: SessionsExecutor, row: NewSessionRow): Promise<SessionRow> {
    const [created] = await db.insert(sessions).values(row).returning();
    if (!created) throw new Error("session insert returned no row");
    return created;
  }

  async findByTokenHash(db: SessionsExecutor, tokenHash: string): Promise<SessionRow | undefined> {
    const [row] = await db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash));
    return row;
  }

  async touch(
    db: SessionsExecutor,
    id: string,
    lastSeenAt: Date,
    idleExpiresAt: Date,
  ): Promise<void> {
    await db.update(sessions).set({ lastSeenAt, idleExpiresAt }).where(eq(sessions.id, id));
  }

  async deleteByTokenHash(db: SessionsExecutor, tokenHash: string): Promise<void> {
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  async deleteById(db: SessionsExecutor, id: string): Promise<void> {
    await db.delete(sessions).where(eq(sessions.id, id));
  }

  /** Deletes every session of the user, except `keepSessionId` when given (ADR-019 rule 9.1). */
  async deleteByUser(db: SessionsExecutor, userId: UserId, keepSessionId?: string): Promise<void> {
    const byUser = eq(sessions.userId, userId);
    await db
      .delete(sessions)
      .where(keepSessionId ? and(byUser, ne(sessions.id, keepSessionId)) : byUser);
  }

  /**
   * Deletes every session past its idle or absolute expiry at `now` (ADR-019 rule 1; T-02).
   * Returns the number of rows removed. Live sessions are never touched.
   */
  async deleteExpired(db: SessionsExecutor, now: Date): Promise<number> {
    const removed = await db
      .delete(sessions)
      .where(or(lte(sessions.idleExpiresAt, now), lte(sessions.absoluteExpiresAt, now)))
      .returning({ id: sessions.id });
    return removed.length;
  }
}
