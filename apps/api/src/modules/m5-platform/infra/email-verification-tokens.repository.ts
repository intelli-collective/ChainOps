// Rows of platform.email_verification_tokens (ADR-019 rule 9.3). Private to M5 (ADR-002 rule 5).
// Rows hold the token's hash, never the token.
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import { and, eq, gt, isNotNull, isNull, lte, or } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Tx } from "../../../platform/db/database.service.js";
import { emailVerificationTokens } from "./tables/email-verification-tokens.table.js";

@Injectable()
export class EmailVerificationTokensRepository {
  /** Stops every still-usable token of the user. */
  async invalidateOpenInTx(tx: Tx, userId: UserId, now: Date): Promise<void> {
    await tx
      .update(emailVerificationTokens)
      .set({ invalidatedAt: now })
      .where(
        and(
          eq(emailVerificationTokens.userId, userId),
          isNull(emailVerificationTokens.usedAt),
          isNull(emailVerificationTokens.invalidatedAt),
        ),
      );
  }

  async insertInTx(tx: Tx, userId: UserId, tokenHash: string, expiresAt: Date): Promise<void> {
    await tx.insert(emailVerificationTokens).values({ userId, tokenHash, expiresAt });
  }

  /** Whose token this is, whatever its state. Takes no lock. */
  async findUserIdInTx(tx: Tx, tokenHash: string): Promise<UserId | undefined> {
    const [row] = await tx
      .select({ userId: emailVerificationTokens.userId })
      .from(emailVerificationTokens)
      .where(eq(emailVerificationTokens.tokenHash, tokenHash));
    return row ? (row.userId as UserId) : undefined;
  }

  /**
   * Marks the token used and returns its user, or undefined when the token is unknown, used,
   * replaced or expired. One statement, so two requests with the same link cannot both succeed.
   */
  async consumeInTx(tx: Tx, tokenHash: string, now: Date): Promise<UserId | undefined> {
    const [row] = await tx
      .update(emailVerificationTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(emailVerificationTokens.tokenHash, tokenHash),
          isNull(emailVerificationTokens.usedAt),
          isNull(emailVerificationTokens.invalidatedAt),
          gt(emailVerificationTokens.expiresAt, now),
        ),
      )
      .returning({ userId: emailVerificationTokens.userId });
    return row ? (row.userId as UserId) : undefined;
  }

  /** Deletes used, replaced and expired tokens (`m5.cleanup-sessions`). Returns how many. */
  async deleteDead(db: NodePgDatabase | Tx, now: Date): Promise<number> {
    const removed = await db
      .delete(emailVerificationTokens)
      .where(
        or(
          isNotNull(emailVerificationTokens.usedAt),
          isNotNull(emailVerificationTokens.invalidatedAt),
          lte(emailVerificationTokens.expiresAt, now),
        ),
      )
      .returning({ id: emailVerificationTokens.id });
    return removed.length;
  }
}
