import { Inject, Injectable } from "@nestjs/common";
import {
  links,
  m5,
  type AlertId,
  type AlertRuleId,
  type CallContext,
  type NotificationEventId,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { AlertsRepository } from "../infra/alerts.repository.js";
import {
  exceedsEventVolume,
  eventWindowStart,
  occurrenceEffect,
} from "../domain/alert-occurrence.js";
import { ALERT_RULE_SOURCE, type AlertRuleSource } from "./alert-rule-source.js";

@Injectable()
export class AlertEvaluationService {
  constructor(
    private readonly alerts: AlertsRepository,
    @Inject(ALERT_RULE_SOURCE) private readonly rules: AlertRuleSource,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
  ) {}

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
    const volume = await this.alerts.volumeInTx(tx, rule, start, end);
    if (!exceedsEventVolume(volume.count, rule.threshold) || !volume.last)
      return { effect: "skip" as const };
    const previous = await this.alerts.windowInTx(tx, rule, start);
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
          body: `${rule.contractName}: event volume exceeded the configured threshold.`,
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
