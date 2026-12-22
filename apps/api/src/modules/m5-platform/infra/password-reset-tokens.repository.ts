// Rows of platform.password_reset_tokens (ADR-019 rule 6.1, T-03). Private to M5 (ADR-002 rule 5).
// Rows hold the token's hash, never the token.
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import { and, eq, gt, isNotNull, isNull, lte, or } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Tx } from "../../../platform/db/database.service.js";
import { passwordResetTokens } from "./tables/password-reset-tokens.table.js";

@Injectable()
export class PasswordResetTokensRepository {
  /** Stops every still-usable token of the user. */
  async invalidateOpenInTx(tx: Tx, userId: UserId, now: Date): Promise<void> {
    await tx
      .update(passwordResetTokens)
      .set({ invalidatedAt: now })
      .where(
        and(
          eq(passwordResetTokens.userId, userId),
          isNull(passwordResetTokens.usedAt),
          isNull(passwordResetTokens.invalidatedAt),
        ),
      );
  }

  async insertInTx(tx: Tx, userId: UserId, tokenHash: string, expiresAt: Date): Promise<void> {
    await tx.insert(passwordResetTokens).values({ userId, tokenHash, expiresAt });
  }

  /**
   * True when a token was made for the user since `since`. The per-account limit of ADR-019 rule
   * 6.3: a request inside that window sends no second e-mail.
   */
  async hasCreatedSinceInTx(tx: Tx, userId: UserId, since: Date): Promise<boolean> {
    const [row] = await tx
      .select({ id: passwordResetTokens.id })
      .from(passwordResetTokens)
      .where(and(eq(passwordResetTokens.userId, userId), gt(passwordResetTokens.createdAt, since)))
      .limit(1);
    return row !== undefined;
  }

  /** Whose token this is, whatever its state. Takes no lock. */
  async findUserIdInTx(tx: Tx, tokenHash: string): Promise<UserId | undefined> {
    const [row] = await tx
      .select({ userId: passwordResetTokens.userId })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash));
    return row ? (row.userId as UserId) : undefined;
  }

  /**
   * True when the token could still be used at `now`. A plain read: `consumeInTx` stays the
   * only thing that decides, this only saves work for links that cannot succeed.
   */
  async isLiveInTx(tx: Tx, tokenHash: string, now: Date): Promise<boolean> {
    const [row] = await tx
      .select({ id: passwordResetTokens.id })
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          isNull(passwordResetTokens.invalidatedAt),
          gt(passwordResetTokens.expiresAt, now),
        ),
      );
    return row !== undefined;
  }

  /**
   * Marks the token used and returns its user, or undefined when the token is unknown, used,
   * replaced or expired. One statement, so two requests with the same link cannot both succeed.
   */
  async consumeInTx(tx: Tx, tokenHash: string, now: Date): Promise<UserId | undefined> {
    const [row] = await tx
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          isNull(passwordResetTokens.invalidatedAt),
          gt(passwordResetTokens.expiresAt, now),
        ),
      )
      .returning({ userId: passwordResetTokens.userId });
    return row ? (row.userId as UserId) : undefined;
  }

  /** Deletes used, replaced and expired tokens (`m5.cleanup-sessions`). Returns how many. */
  async deleteDead(db: NodePgDatabase | Tx, now: Date): Promise<number> {
    const removed = await db
      .delete(passwordResetTokens)
      .where(
        or(
          isNotNull(passwordResetTokens.usedAt),
          isNotNull(passwordResetTokens.invalidatedAt),
          lte(passwordResetTokens.expiresAt, now),
        ),
      )
      .returning({ id: passwordResetTokens.id });
    return removed.length;
  }
}
