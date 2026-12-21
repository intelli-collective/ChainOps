import { Injectable } from "@nestjs/common";
import type { AlertId, AlertState, ProjectId } from "@chainops/contracts";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import type { EvaluationRule } from "../application/alert-rule-source.js";
import { alerts, alertWindows } from "./tables/alerts.table.js";
import { contractEvents } from "./tables/contract-events.table.js";
import { watchers } from "./tables/watchers.table.js";

export type AlertRow = typeof alerts.$inferSelect;
export type AlertWindowRow = typeof alertWindows.$inferSelect;
@Injectable()
export class AlertsRepository {
  async volumeInTx(tx: Tx, rule: EvaluationRule, start: Date, end: Date) {
    const [row] = await tx
      .select({
        count: sql<string>`count(*)::text`,
        last: sql<Date | string | null>`max(${contractEvents.blockTime})`,
      })
      .from(contractEvents)
      .innerJoin(watchers, eq(watchers.id, contractEvents.watcherId))
      .where(
        and(
          eq(watchers.projectId, rule.projectId),
          eq(watchers.registryEntryId, rule.registryEntryId),
          eq(contractEvents.eventSignature, rule.eventSignature),
          eq(contractEvents.isInvalidated, false),
          gte(contractEvents.blockTime, start),
          lt(contractEvents.blockTime, end),
        ),
      );
    return { count: BigInt(row?.count ?? "0"), last: row?.last ? new Date(row.last) : null };
  }
  /** Distinct UTC window starts that hold matching, valid events in [since, through). */
  async windowStartsInTx(
    tx: Tx,
    rule: EvaluationRule,
    since: Date,
    through: Date,
  ): Promise<Date[]> {
    const seconds = rule.windowMinutes * 60;
    const rows = await tx
      .selectDistinct({
        start: sql<string>`(floor(extract(epoch from ${contractEvents.blockTime}) / ${seconds}) * ${seconds})::bigint::text`,
      })
      .from(contractEvents)
      .innerJoin(watchers, eq(watchers.id, contractEvents.watcherId))
      .where(
        and(
          eq(watchers.projectId, rule.projectId),
          eq(watchers.registryEntryId, rule.registryEntryId),
          eq(contractEvents.eventSignature, rule.eventSignature),
          eq(contractEvents.isInvalidated, false),
          gte(contractEvents.blockTime, since),
          lt(contractEvents.blockTime, through),
        ),
      );
    return rows
      .map((row) => new Date(Number(row.start) * 1000))
      .sort((a, b) => a.getTime() - b.getTime());
  }
  async windowInTx(tx: Tx, rule: EvaluationRule, start: Date): Promise<AlertWindowRow | undefined> {
    return (
      await tx
        .select()
        .from(alertWindows)
        .where(
          and(
            eq(alertWindows.ruleId, rule.id),
            eq(alertWindows.ruleVersion, rule.version),
            eq(alertWindows.windowStart, start),
          ),
        )
        .limit(1)
    )[0];
  }
  async refreshWindowInTx(
    tx: Tx,
    rule: EvaluationRule,
    start: Date,
    count: bigint,
    alertId: AlertId,
    last: Date,
  ) {
    await tx
      .update(alertWindows)
      .set({ observedCount: count })
      .where(
        and(
          eq(alertWindows.ruleId, rule.id),
          eq(alertWindows.ruleVersion, rule.version),
          eq(alertWindows.windowStart, start),
        ),
      );
    await tx
      .update(alerts)
      .set({
        firstTriggeredAt: sql`least(${alerts.firstTriggeredAt}, ${last})`,
        lastTriggeredAt: sql`greatest(${alerts.lastTriggeredAt}, ${last})`,
      })
      .where(and(eq(alerts.id, alertId), eq(alerts.projectId, rule.projectId)));
  }
  async unresolvedInTx(tx: Tx, rule: EvaluationRule): Promise<AlertRow | null> {
    return (
      (
        await tx
          .select()
          .from(alerts)
          .where(
            and(
              eq(alerts.projectId, rule.projectId),
              eq(alerts.ruleId, rule.id),
              eq(alerts.ruleVersion, rule.version),
              eq(alerts.registryEntryId, rule.registryEntryId),
              inArray(alerts.state, ["open", "acknowledged"]),
            ),
          )
          .for("update")
          .limit(1)
      )[0] ?? null
    );
  }
  async createInTx(tx: Tx, rule: EvaluationRule, last: Date): Promise<AlertRow> {
    const [row] = await tx
      .insert(alerts)
      .values({
        projectId: rule.projectId,
        ruleId: rule.id,
        ruleVersion: rule.version,
        registryEntryId: rule.registryEntryId,
        ruleName: rule.name,
        contractName: rule.contractName,
        contractAddress: rule.contractAddress,
        eventSignature: rule.eventSignature,
        severity: rule.severity,
        firstTriggeredAt: last,
        lastTriggeredAt: last,
      })
      .returning();
    return row!;
  }
  async groupInTx(tx: Tx, row: AlertRow, last: Date): Promise<AlertRow> {
    const [updated] = await tx
      .update(alerts)
      .set({
        occurrences: sql`${alerts.occurrences}+1`,
        firstTriggeredAt: sql`least(${alerts.firstTriggeredAt}, ${last})`,
        lastTriggeredAt: sql`greatest(${alerts.lastTriggeredAt}, ${last})`,
      })
      .where(eq(alerts.id, row.id))
      .returning();
    return updated!;
  }
  async recordWindowInTx(
    tx: Tx,
    rule: EvaluationRule,
    row: AlertRow,
    start: Date,
    end: Date,
    count: bigint,
  ) {
    await tx.insert(alertWindows).values({
      ruleId: rule.id,
      ruleVersion: rule.version,
      alertId: row.id,
      windowStart: start,
      windowEnd: end,
      observedCount: count,
    });
  }
  async pageInTx(
    tx: Tx,
    projectId: ProjectId,
    limit: number,
    cursor?: AlertId,
    state?: AlertState,
  ): Promise<AlertRow[]> {
    return tx
      .select()
      .from(alerts)
      .where(
        and(
          eq(alerts.projectId, projectId),
          cursor ? lt(alerts.id, cursor) : undefined,
          state ? eq(alerts.state, state) : undefined,
        ),
      )
      .orderBy(desc(alerts.id))
      .limit(limit);
  }
  async getInTx(tx: Tx, projectId: ProjectId, id: AlertId): Promise<AlertRow | null> {
    return (
      (
        await tx
          .select()
          .from(alerts)
          .where(and(eq(alerts.projectId, projectId), eq(alerts.id, id)))
          .limit(1)
      )[0] ?? null
    );
  }
  async windowsInTx(tx: Tx, alertId: AlertId, limit = 50): Promise<AlertWindowRow[]> {
    return tx
      .select()
      .from(alertWindows)
      .where(eq(alertWindows.alertId, alertId))
      .orderBy(desc(alertWindows.windowStart))
      .limit(limit);
  }
}
