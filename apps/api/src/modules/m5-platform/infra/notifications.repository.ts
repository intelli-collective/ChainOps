// Inbox rows (Shared-Tables T-11). Private to M5 (ADR-002 rule 5): only the delivery handler
// inserts, through NotificationService. Producers never reach this table.
import { Injectable } from "@nestjs/common";
import type { Tx } from "../../../platform/db/database.service.js";
import { notifications } from "./tables/notifications.table.js";

export type NewNotificationRow = Omit<
  typeof notifications.$inferInsert,
  "id" | "createdAt" | "readAt"
>;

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
}
