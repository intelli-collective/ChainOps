import { Inject, Injectable } from "@nestjs/common";
import {
  links,
  m5,
  type AlertId,
  type AlertRuleId,
  type CallContext,
  type NotificationEventId,
  type ProjectId,
  type RegistryEntryId,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { AlertsRepository } from "../infra/alerts.repository.js";
import { TransactionsRepository } from "../infra/transactions.repository.js";
import {
  exceedsEventVolume,
  eventWindowStart,
  occurrenceEffect,
} from "../domain/alert-occurrence.js";
import {
  ALERT_RULE_SOURCE,
  type AlertRuleSource,
  type EvaluationRule,
} from "./alert-rule-source.js";

@Injectable()
export class AlertEvaluationService {
  constructor(
    private readonly alerts: AlertsRepository,
    private readonly transactions: TransactionsRepository,
    @Inject(ALERT_RULE_SOURCE) private readonly rules: AlertRuleSource,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
  ) {}
  /** The one evidence source each rule type counts against (ADR-023 r6 for Transaction). */
  private windowStartsForInTx(tx: Tx, rule: EvaluationRule, since: Date, through: Date) {
    return rule.type === "transaction"
      ? this.transactions.windowStartsInTx(tx, rule, rule.windowMinutes, since, through)
      : this.alerts.windowStartsInTx(tx, rule, since, through);
  }
  private volumeForInTx(tx: Tx, rule: EvaluationRule, start: Date, end: Date) {
    return rule.type === "transaction"
      ? this.transactions.volumeInTx(tx, rule, start, end)
      : this.alerts.volumeInTx(tx, rule, start, end);
  }

  /** Called by the indexer in its event/checkpoint transaction after a checkpoint commit.
   * Evaluates every enabled rule of the watched contract for windows that hold events
   * confirmed since the previous saved checkpoint. Closed-window checks stay in
   * evaluateWindowInTx, so re-evaluating an earlier window is inert.
   */
  async evaluateTargetInTx(
    tx: Tx,
    ctx: CallContext,
    target: { projectId: ProjectId; registryEntryId: RegistryEntryId },
    since: Date,
    confirmedThrough: Date,
  ): Promise<number> {
    if (ctx.projectId !== target.projectId) return 0;
    let raised = 0;
    for (const ruleId of await this.rules.enabledForTargetInTx(
      tx,
      target.projectId,
      target.registryEntryId,
    )) {
      const rule = await this.rules.findLockedInTx(tx, ctx, ruleId);
      if (!rule?.enabled) continue;
      const lookback = new Date(since.getTime() - rule.windowMinutes * 60_000);
      for (const window of await this.windowStartsForInTx(tx, rule, lookback, confirmedThrough)) {
        const result = await this.evaluateWindowInTx(tx, ctx, rule.id, window, confirmedThrough);
        if (result.effect !== "skip") raised++;
      }
    }
    return raised;
  }

  /**
   * ADR-023 r5.3, called in the reorg transaction right after events were invalidated.
   * Counts each affected window again from valid events only. A window that no longer
   * meets its rule is taken back: its alert loses one occurrence, keeps its state, and no
   * notification is sent or withdrawn. Returns the number of windows taken back.
   */
  async reconcileTargetInTx(
    tx: Tx,
    ctx: CallContext,
    target: { projectId: ProjectId; registryEntryId: RegistryEntryId },
    invalidatedEventIds: readonly string[],
  ): Promise<number> {
    if (ctx.projectId !== target.projectId) return 0;
    let taken = 0;
    for (const affected of await this.alerts.windowsWithEventsInTx(
      tx,
      target.projectId,
      target.registryEntryId,
      invalidatedEventIds,
    )) {
      const { window } = affected;
      const volume = await this.alerts.volumeInTx(
        tx,
        affected,
        window.windowStart,
        window.windowEnd,
      );
      const rule = await this.rules.findLockedInTx(tx, ctx, window.ruleId);
      // ASSUMPTION: an edited rule keeps no copy of its older threshold (LATER-M3-014), so a
      // window of an older version counts while any valid event remains in it.
      const counts =
        rule?.version === window.ruleVersion
          ? exceedsEventVolume(volume.count, rule.threshold)
          : volume.count > 0n;
      if (counts) {
        if (volume.count !== window.observedCount && volume.last)
          await this.alerts.refreshWindowInTx(
            tx,
            { id: window.ruleId, version: window.ruleVersion, projectId: affected.projectId },
            window.windowStart,
            volume.count,
            window.alertId,
            volume.last,
          );
      } else if (await this.alerts.invalidateWindowInTx(tx, window, volume.count)) taken++;
    }
    return taken;
  }

  /** Called by the watcher inside its event/checkpoint transaction, after permission recheck.
   * Rule source locks the fresh #206 rule so disable cannot race a new alert. No network I/O.
   * `confirmedThrough` is chain block time, not host time; windows close only after confirmation.
   */
  async evaluateWindowInTx(
    tx: Tx,
    ctx: CallContext,
    ruleId: AlertRuleId,
    window: Date,
    confirmedThrough: Date,
  ): Promise<{ effect: "skip" | "group" | "create"; alertId?: AlertId }> {
    if (
      !ctx.projectId ||
      !(await this.lifecycle.assertProjectActiveInTx(tx, ctx, ctx.projectId)).ok
    )
      return { effect: "skip" as const };
    const rule = await this.rules.findLockedInTx(tx, ctx, ruleId);
    if (!rule || rule.projectId !== ctx.projectId || !rule.enabled)
      return { effect: "skip" as const };
    const start = eventWindowStart(window, rule.windowMinutes);
    const end = new Date(start.getTime() + rule.windowMinutes * 60_000);
    if (end > confirmedThrough) return { effect: "skip" as const };
    const volume = await this.volumeForInTx(tx, rule, start, end);
    if (!exceedsEventVolume(volume.count, rule.threshold) || !volume.last)
      return { effect: "skip" as const };
    const previous = await this.alerts.windowInTx(tx, rule, start);
    if (previous?.invalidatedAt) {
      // A reorg took this window back; re-indexed evidence counts it again. Never a second
      // notification for the same window (ADR-023 r5.3).
      await this.alerts.revalidateWindowInTx(tx, previous, volume.count, volume.last);
      return { effect: "skip" as const, alertId: previous.alertId };
    }
    if (previous) {
      if (volume.count !== previous.observedCount)
        await this.alerts.refreshWindowInTx(
          tx,
          rule,
          start,
          volume.count,
          previous.alertId,
          volume.last,
        );
      return { effect: "skip" as const, alertId: previous.alertId };
    }
    const existing = await this.alerts.unresolvedInTx(tx, rule);
    const effect = occurrenceEffect(false, existing?.state ?? null);
    const alert = existing
      ? await this.alerts.groupInTx(tx, existing, volume.last)
      : await this.alerts.createInTx(tx, rule, volume.last);
    await this.alerts.recordWindowInTx(tx, rule, alert, start, end, volume.count);
    if (effect === "create")
      await this.notifications.publishInTx(tx, ctx, {
        // Alert ID is generated in the same transaction; the created event has one stable identity.
        eventId: alert.id as unknown as NotificationEventId,
        type: "alert.triggered",
        organizationId: ctx.organizationId,
        projectId: rule.projectId,
        resource: { type: "alert", id: alert.id },
        hints: rule.recipientUserIds.length ? { namedRecipientUserIds: rule.recipientUserIds } : {},
        display: {
          title: rule.name,
          body:
            rule.type === "transaction"
              ? `${rule.contractName}: failed transaction count exceeded the configured threshold.`
              : `${rule.contractName}: event volume exceeded the configured threshold.`,
        },
        // Same existing worker convention as M2: jobs lack an organization slug; M5 inbox remains reachable.
        link: links.notifications(),
        data: {
          alertId: alert.id,
          ruleId: rule.id,
          ruleName: rule.name,
          severity: rule.severity,
          registryEntryId: rule.registryEntryId,
          reopened: false,
        },
      });
    return { effect, alertId: alert.id };
  }
}
