import type { WebhookDeliveryId } from "@chainops/contracts";
import { Injectable } from "@nestjs/common";
import { and, eq, gte, sql } from "drizzle-orm";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { webhookDeliveries } from "./tables/webhook-deliveries.table.js";

type Delivery = typeof webhookDeliveries.$inferInsert;
type VerifiedDelivery = Omit<Delivery, "deliveryId" | "claimedDeliveryId" | "result"> & {
  readonly deliveryId: string;
  readonly result: Exclude<Delivery["result"], "invalid_signature">;
};

@Injectable()
export class WebhookDeliveriesRepository {
  constructor(private readonly database: DatabaseService) {}

  /** Only the transaction that claims this delivery may enqueue work for it. */
  async tryInsertVerifiedInTx(
    tx: Tx,
    delivery: VerifiedDelivery,
  ): Promise<WebhookDeliveryId | null> {
    const [inserted] = await tx
      .insert(webhookDeliveries)
      .values(delivery)
      .onConflictDoNothing({ target: webhookDeliveries.deliveryId })
      .returning({ id: webhookDeliveries.id });
    return inserted?.id ?? null;
  }

  async recordAdmissionRefusalInTx(
    tx: Tx,
    id: WebhookDeliveryId,
    result: "project_archived" | "project_deleted" | "runs_disabled" | "quota_exceeded",
  ): Promise<void> {
    await tx.update(webhookDeliveries).set({ result }).where(eq(webhookDeliveries.id, id));
  }

  async recordInvalidSignature(event: string, claimedDeliveryId: string | null): Promise<boolean> {
    return this.database.withTransaction(async (tx) => {
      // One GitHub App per install. Serialize the cap across API processes sharing this DB.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended('chainops.webhook.invalid_signature', 0))`,
      );
      const recent = await tx
        .select({ id: webhookDeliveries.id })
        .from(webhookDeliveries)
        .where(
          and(
            eq(webhookDeliveries.result, "invalid_signature"),
            gte(webhookDeliveries.receivedAt, sql`clock_timestamp() - interval '1 hour'`),
          ),
        )
        .limit(100);
      if (recent.length >= 100) return false;
      await tx.insert(webhookDeliveries).values({
        event,
        claimedDeliveryId,
        result: "invalid_signature",
        receivedAt: sql`clock_timestamp()`,
      });
      return true;
    });
  }

  async isVerifiedInTx(tx: Tx, deliveryId: string): Promise<boolean> {
    const [row] = await tx
      .select({ id: webhookDeliveries.id })
      .from(webhookDeliveries)
      .where(eq(webhookDeliveries.deliveryId, deliveryId))
      .limit(1);
    return row !== undefined;
  }

  /** ADR-018 rule 3.3: update duplicate metadata in a separate statement after the claim. */
  async recordDuplicate(deliveryId: string): Promise<void> {
    await this.database.db
      .update(webhookDeliveries)
      .set({
        duplicateCount: sql`${webhookDeliveries.duplicateCount} + 1`,
        lastDuplicateAt: sql`now()`,
      })
      .where(eq(webhookDeliveries.deliveryId, deliveryId));
  }
}
