// Inbox rows (Shared-Tables T-11). Private to M5 (ADR-002 rule 5): only the delivery handler
// inserts, through NotificationService; the inbox reads and sets `read_at` for the recipient
// only (M5.7.F02). Producers never reach this table.
import { Injectable } from "@nestjs/common";
import { and, count, desc, eq, getTableColumns, isNull, sql } from "drizzle-orm";
import type { UserId } from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { notifications } from "./tables/notifications.table.js";

export type NewNotificationRow = Omit<
  typeof notifications.$inferInsert,
  "id" | "createdAt" | "readAt"
>;

export type InboxRow = typeof notifications.$inferSelect;

export type InboxRowWithCursor = InboxRow & { readonly createdAtText: string };

export interface InboxCursor {
  readonly createdAt: string;
  readonly id: string;
}

export interface ListInboxOptions {
  readonly limit: number;
  readonly unreadOnly?: boolean;
  readonly cursor?: InboxCursor;
}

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
  listForRecipientInTx(
    tx: Tx,
    recipientUserId: UserId,
    limitOrOptions: number | ListInboxOptions,
  ): Promise<InboxRowWithCursor[]> {
    const opts: ListInboxOptions =
      typeof limitOrOptions === "number" ? { limit: limitOrOptions } : limitOrOptions;
    const conditions = [eq(notifications.recipientUserId, recipientUserId)];
    if (opts.unreadOnly) {
      conditions.push(isNull(notifications.readAt));
    }
    if (opts.cursor) {
      const c = opts.cursor;
      conditions.push(
        sql`(${notifications.createdAt}, ${notifications.id}) < (${c.createdAt}::timestamptz, ${c.id}::uuid)`,
      );
    }
    return tx
      .select({
        ...getTableColumns(notifications),
        createdAtText: sql<string>`to_char(${notifications.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
      })
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(opts.limit);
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

  /**
   * Marks every unread notification for `recipientUserId` as read, leaving already-read rows
   * and other users' rows untouched. Returns how many rows were updated.
   */
  async markAllReadInTx(tx: Tx, recipientUserId: UserId): Promise<number> {
    const updated = await tx
      .update(notifications)
      .set({ readAt: sql`now()` })
      .where(and(eq(notifications.recipientUserId, recipientUserId), isNull(notifications.readAt)))
      .returning({ id: notifications.id });
    return updated.length;
  }
}
