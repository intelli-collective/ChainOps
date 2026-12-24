import { Injectable } from "@nestjs/common";
import type { AlertId, AlertState, ProjectId, RegistryEntryId, UserId } from "@chainops/contracts";
import { and, desc, eq, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import type { EvaluationRule } from "../application/alert-rule-source.js";
import { alerts, alertStatusHistory, alertWindows } from "./tables/alerts.table.js";
import { contractEvents } from "./tables/contract-events.table.js";
import { watchers } from "./tables/watchers.table.js";

export type AlertRow = typeof alerts.$inferSelect;
export type AlertWindowRow = typeof alertWindows.$inferSelect;
/** The event filter of a rule; enough to count a window again after a reorg. Event rules only:
 * reconcileTargetInTx's affected windows always come from contract_events joins (ADR-023 r6.3). */
export type VolumeFilter = Pick<
  Extract<EvaluationRule, { type: "event" }>,
  "projectId" | "registryEntryId" | "eventSignature"
>;
export type AlertHistoryRow = typeof alertStatusHistory.$inferSelect;
@Injectable()
export class AlertsRepository {
  async volumeInTx(tx: Tx, rule: VolumeFilter, start: Date, end: Date) {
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
    rule: VolumeFilter & Pick<EvaluationRule, "windowMinutes">,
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
    rule: Pick<EvaluationRule, "id" | "version" | "projectId">,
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
        type: rule.type,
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
  /**
   * Counted windows of a contract whose evidence includes the given (now invalidated)
   * events. Windows already taken back are skipped. Rows are locked for the recount.
   */
  async windowsWithEventsInTx(
    tx: Tx,
    projectId: ProjectId,
    registryEntryId: RegistryEntryId,
    eventIds: readonly string[],
  ): Promise<(VolumeFilter & { window: AlertWindowRow })[]> {
    if (!eventIds.length) return [];
    const rows = await tx
      .selectDistinct({
        window: alertWindows,
        projectId: alerts.projectId,
        registryEntryId: alerts.registryEntryId,
        eventSignature: alerts.eventSignature,
      })
      .from(alertWindows)
      .innerJoin(alerts, eq(alerts.id, alertWindows.alertId))
      .innerJoin(
        contractEvents,
        and(
          inArray(contractEvents.id, [...eventIds]),
          eq(contractEvents.eventSignature, alerts.eventSignature),
          gte(contractEvents.blockTime, alertWindows.windowStart),
          lt(contractEvents.blockTime, alertWindows.windowEnd),
        ),
      )
      .innerJoin(
        watchers,
        and(
          eq(watchers.id, contractEvents.watcherId),
          eq(watchers.registryEntryId, alerts.registryEntryId),
        ),
      )
      .where(
        and(
          eq(alerts.projectId, projectId),
          eq(alerts.registryEntryId, registryEntryId),
          isNull(alertWindows.invalidatedAt),
        ),
      )
      .orderBy(alertWindows.windowStart);
    // The join only matches a contract_events row, so alerts.eventSignature is never null here
    // (Transaction alerts have no contract_events and are excluded by construction).
    return rows as (VolumeFilter & { window: AlertWindowRow })[];
  }
  /** ADR-023 r5.3: the window no longer counts; the alert keeps its state and notifications. */
  async invalidateWindowInTx(tx: Tx, window: AlertWindowRow, count: bigint) {
    const [taken] = await tx
      .update(alertWindows)
      .set({ invalidatedAt: sql`now()`, ...(count > 0n ? { observedCount: count } : {}) })
      .where(
        and(
          eq(alertWindows.ruleId, window.ruleId),
          eq(alertWindows.ruleVersion, window.ruleVersion),
          eq(alertWindows.windowStart, window.windowStart),
          isNull(alertWindows.invalidatedAt),
        ),
      )
      .returning({ alertId: alertWindows.alertId });
    if (!taken) return false;
    await tx
      .update(alerts)
      .set({ occurrences: sql`greatest(${alerts.occurrences} - 1, 0)` })
      .where(eq(alerts.id, taken.alertId));
    return true;
  }
  /** New valid evidence counts a taken-back window again, on its original alert. */
  async revalidateWindowInTx(tx: Tx, window: AlertWindowRow, count: bigint, last: Date) {
    const [restored] = await tx
      .update(alertWindows)
      .set({ invalidatedAt: null, observedCount: count })
      .where(
        and(
          eq(alertWindows.ruleId, window.ruleId),
          eq(alertWindows.ruleVersion, window.ruleVersion),
          eq(alertWindows.windowStart, window.windowStart),
          sql`${alertWindows.invalidatedAt} is not null`,
        ),
      )
      .returning({ alertId: alertWindows.alertId });
    if (!restored) return false;
    await tx
      .update(alerts)
      .set({
        occurrences: sql`${alerts.occurrences} + 1`,
        lastTriggeredAt: sql`greatest(${alerts.lastTriggeredAt}, ${last})`,
      })
      .where(eq(alerts.id, restored.alertId));
    return true;
  }
  async windowsInTx(tx: Tx, alertId: AlertId, limit = 50): Promise<AlertWindowRow[]> {
    return tx
      .select()
      .from(alertWindows)
      .where(eq(alertWindows.alertId, alertId))
      .orderBy(desc(alertWindows.windowStart))
      .limit(limit);
  }
  /** Locks one alert of the project for a member command. */
  async lockInTx(tx: Tx, projectId: ProjectId, id: AlertId): Promise<AlertRow | null> {
    return (
      (
        await tx
          .select()
          .from(alerts)
          .where(and(eq(alerts.projectId, projectId), eq(alerts.id, id)))
          .for("update")
          .limit(1)
      )[0] ?? null
    );
  }
  /** Another Open/Acknowledged alert for the same rule version and contract, if any. */
  async otherUnresolvedInTx(tx: Tx, row: AlertRow): Promise<boolean> {
    const found = await tx
      .select({ id: alerts.id })
      .from(alerts)
      .where(
        and(
          eq(alerts.ruleId, row.ruleId),
          eq(alerts.ruleVersion, row.ruleVersion),
          eq(alerts.registryEntryId, row.registryEntryId),
          ne(alerts.id, row.id),
          inArray(alerts.state, ["open", "acknowledged"]),
        ),
      )
      .limit(1);
    return found.length > 0;
  }
  /** Compare-and-set (ADR-023 r7.1): null when the state is no longer `from`. */
  async transitionInTx(
    tx: Tx,
    id: AlertId,
    from: AlertState,
    to: AlertState,
  ): Promise<AlertRow | null> {
    const [row] = await tx
      .update(alerts)
      .set({ state: to })
      .where(and(eq(alerts.id, id), eq(alerts.state, from)))
      .returning();
    return row ?? null;
  }
  async recordHistoryInTx(
    tx: Tx,
    row: AlertRow,
    from: AlertState,
    to: AlertState,
    actorUserId: UserId,
    note: string | null,
  ): Promise<AlertHistoryRow> {
    const [history] = await tx
      .insert(alertStatusHistory)
      .values({
        alertId: row.id,
        projectId: row.projectId,
        fromState: from,
        toState: to,
        actorUserId,
        note,
      })
      .returning();
    return history!;
  }
  async historyInTx(tx: Tx, alertId: AlertId, limit = 50): Promise<AlertHistoryRow[]> {
    return tx
      .select()
      .from(alertStatusHistory)
      .where(eq(alertStatusHistory.alertId, alertId))
      .orderBy(desc(alertStatusHistory.createdAt), desc(alertStatusHistory.id))
      .limit(limit);
  }
}
