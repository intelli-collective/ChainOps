import { Injectable } from "@nestjs/common";
import type { AlertRuleId, ProjectId, UserId, RegistryEntryId } from "@chainops/contracts";
import { and, desc, eq, lt, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { alertRuleRecipients, alertRules } from "./tables/alert-rules.table.js";
export type AlertRuleRow = typeof alertRules.$inferSelect;

@Injectable()
export class AlertRulesRepository {
  async listInTx(
    tx: Tx,
    projectId: ProjectId,
    limit: number,
    cursor?: AlertRuleId,
  ): Promise<AlertRuleRow[]> {
    return tx
      .select()
      .from(alertRules)
      .where(
        and(eq(alertRules.projectId, projectId), cursor ? lt(alertRules.id, cursor) : undefined),
      )
      .orderBy(desc(alertRules.id))
      .limit(limit);
  }
  async insertInTx(tx: Tx, values: typeof alertRules.$inferInsert): Promise<AlertRuleRow> {
    const [row] = await tx.insert(alertRules).values(values).returning();
    return row!;
  }
  async recipientsInTx(
    tx: Tx,
    ruleId: AlertRuleId,
    userIds: readonly (typeof alertRuleRecipients.$inferInsert.userId)[],
  ) {
    if (userIds.length)
      await tx.insert(alertRuleRecipients).values(userIds.map((userId) => ({ ruleId, userId })));
  }
  async replaceRecipientsInTx(tx: Tx, ruleId: AlertRuleId, userIds: readonly UserId[]) {
    await tx.delete(alertRuleRecipients).where(eq(alertRuleRecipients.ruleId, ruleId));
    await this.recipientsInTx(tx, ruleId, userIds);
  }
  /** Caller holds the row lock. A content edit is a new rule version (LATER-M3-014). */
  async updateInTx(
    tx: Tx,
    projectId: ProjectId,
    ruleId: AlertRuleId,
    values: Partial<typeof alertRules.$inferInsert>,
  ): Promise<AlertRuleRow> {
    const [row] = await tx
      .update(alertRules)
      .set({ ...values, version: sql`${alertRules.version} + 1` })
      .where(and(eq(alertRules.projectId, projectId), eq(alertRules.id, ruleId)))
      .returning();
    return row!;
  }
  async findInTx(
    tx: Tx,
    projectId: ProjectId,
    ruleId: AlertRuleId,
    lock = false,
  ): Promise<AlertRuleRow | undefined> {
    const query = tx
      .select()
      .from(alertRules)
      .where(and(eq(alertRules.projectId, projectId), eq(alertRules.id, ruleId)));
    const rows = lock ? await query.for("update") : await query;
    return rows[0];
  }
  async enabledForTargetInTx(
    tx: Tx,
    projectId: ProjectId,
    registryEntryId: RegistryEntryId,
  ): Promise<AlertRuleId[]> {
    const rows = await tx
      .select({ id: alertRules.id })
      .from(alertRules)
      .where(
        and(
          eq(alertRules.projectId, projectId),
          eq(alertRules.registryEntryId, registryEntryId),
          eq(alertRules.enabled, true),
        ),
      )
      .orderBy(alertRules.id);
    return rows.map((row) => row.id);
  }
  /** ADR-023 r6.1: transaction collection runs only for watchers with an enabled Transaction rule. */
  async hasEnabledTransactionRuleInTx(
    tx: Tx,
    projectId: ProjectId,
    registryEntryId: RegistryEntryId,
  ): Promise<boolean> {
    const rows = await tx
      .select({ id: alertRules.id })
      .from(alertRules)
      .where(
        and(
          eq(alertRules.projectId, projectId),
          eq(alertRules.registryEntryId, registryEntryId),
          eq(alertRules.enabled, true),
          eq(alertRules.type, "transaction"),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }
  async recipientIdsInTx(tx: Tx, ruleId: AlertRuleId): Promise<UserId[]> {
    const rows = await tx
      .select({ id: alertRuleRecipients.userId })
      .from(alertRuleRecipients)
      .where(eq(alertRuleRecipients.ruleId, ruleId));
    return rows.map((row) => row.id);
  }
  async statusInTx(
    tx: Tx,
    projectId: ProjectId,
    ruleId: AlertRuleId,
    enabled: boolean,
  ): Promise<AlertRuleRow> {
    const [row] = await tx
      .update(alertRules)
      .set({ enabled })
      .where(and(eq(alertRules.projectId, projectId), eq(alertRules.id, ruleId)))
      .returning();
    return row!;
  }
}
