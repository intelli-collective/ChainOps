// Inbox rows (Shared-Tables T-11). Private to M5 (ADR-002 rule 5): only the delivery handler
// inserts, through NotificationService; the inbox reads and sets `read_at` for the recipient
// only (M5.7.F02). Producers never reach this table.
import { Injectable } from "@nestjs/common";
import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import type { UserId } from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { notifications } from "./tables/notifications.table.js";

export type NewNotificationRow = Omit<
  typeof notifications.$inferInsert,
  "id" | "createdAt" | "readAt"
>;

export type InboxRow = typeof notifications.$inferSelect;

@Injectable()
export class NotificationsRepository {
  /**
   * Inserts one row per recipient. A row that already exists for the same
   * `(source_event_id, recipient_user_id)` is left alone, so a job delivered twice adds nothing
   * (TST-08). Returns how many rows were new.
   */
  async insertManyInTx(tx: Tx, rows: ReadonlyArray<NewNotificationRow>): Promise<number> {
    if (rows.length === 0) return 0;
    const created = await tx
      .insert(notifications)
      .values([...rows])
      .onConflictDoNothing({ target: [notifications.sourceEventId, notifications.recipientUserId] })
      .returning({ id: notifications.id });
    return created.length;
  }

  /** The recipient's newest rows first, ties by id (API-17). Uses the inbox index. */
  listForRecipientInTx(tx: Tx, recipientUserId: UserId, limit: number): Promise<InboxRow[]> {
    return tx
      .select()
      .from(notifications)
      .where(eq(notifications.recipientUserId, recipientUserId))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit);
  }

  async countUnreadInTx(tx: Tx, recipientUserId: UserId): Promise<number> {
    const [row] = await tx
      .select({ unread: count() })
      .from(notifications)
      .where(and(eq(notifications.recipientUserId, recipientUserId), isNull(notifications.readAt)));
    return row?.unread ?? 0;
  }

  /**
   * Sets `read_at` once; a second call keeps the first time. Only the recipient's own row
   * matches, so another user's id finds nothing. Returns false when no such row is theirs.
   */
  async markReadInTx(tx: Tx, recipientUserId: UserId, id: string): Promise<boolean> {
    const updated = await tx
      .update(notifications)
      .set({ readAt: sql`coalesce(${notifications.readAt}, now())` })
      .where(and(eq(notifications.id, id), eq(notifications.recipientUserId, recipientUserId)))
      .returning({ id: notifications.id });
    return updated.length > 0;
  }
}
