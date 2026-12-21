import { Inject, Injectable } from "@nestjs/common";
import {
  links,
  m5,
  type AlertId,
  type CallContext,
  type NotificationEventId,
  type ProjectId,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import { alertTransition, type AlertCommand } from "../domain/alert-transition.js";
import { AlertsRepository, type AlertRow } from "../infra/alerts.repository.js";
import {
  ALERT_RULE_SOURCE,
  type AlertRuleSource,
  type EvaluationRule,
} from "./alert-rule-source.js";

const auditAction = {
  acknowledge: "m3.alert.acknowledged",
  resolve: "m3.alert.resolved",
  reopen: "m3.alert.reopened",
} as const;

const notFound = () =>
  toProblem({
    category: "notFound",
    code: "PLATFORM_NOT_FOUND",
    message: "Not found, or you don't have access.",
  });
const notAllowed = () =>
  toProblem({
    category: "conflict",
    code: "M3_ALERT_TRANSITION_NOT_ALLOWED",
    message: "This alert can't be changed that way.",
  });
const stale = () =>
  toProblem({
    category: "staleContext",
    code: "M3_ALERT_STALE",
    message: "This alert was just updated. Reload to see the latest.",
  });

/**
 * Member commands on an alert (ADR-023 r7): acknowledge, resolve, reopen.
 * State change, status history, audit and (on reopen) the notification commit together (R11).
 */
@Injectable()
export class AlertHandlingService {
  constructor(
    private readonly database: DatabaseService,
    private readonly alerts: AlertsRepository,
    @Inject(ALERT_RULE_SOURCE) private readonly rules: AlertRuleSource,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
  ) {}

  /**
   * `expectedState` is the state the member saw. If the alert moved since, the command is
   * refused as stale instead of applying to a state the member never saw (M3_ALERT_STALE).
   */
  async handle(
    ctx: CallContext,
    projectId: ProjectId,
    alertId: AlertId,
    command: AlertCommand,
    input: { expectedState: AlertRow["state"]; note: string | null },
  ): Promise<AlertRow> {
    await this.permissions.assertCan(ctx, "alert.handle", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    if (ctx.actor.kind !== "user") throw notAllowed();
    const actorUserId = ctx.actor.userId;
    return this.database.withTransaction(async (tx) => {
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) throw toProblem(active.error);
      // Reopen locks the rule before the alert, the same order as the evaluator, so a reopen and
      // a new alert of the same rule (or two reopens) queue instead of deadlocking (R275-02).
      let rule: EvaluationRule | null = null;
      if (command === "reopen") {
        const seen = await this.alerts.getInTx(tx, projectId, alertId);
        if (!seen) throw notFound();
        rule = await this.rules.findLockedInTx(tx, ctx, seen.ruleId);
      }
      const current = await this.alerts.lockInTx(tx, projectId, alertId);
      if (!current) throw notFound();
      if (current.state !== input.expectedState) throw stale();
      const to = alertTransition(current.state, command);
      if (!to) throw notAllowed();
      // ASSUMPTION (developer-approved plan A): only one unresolved alert per rule version and
      // contract may exist (#249 unique index), so reopen is refused while another is unresolved.
      if (command === "reopen" && (await this.alerts.otherUnresolvedInTx(tx, current)))
        throw notAllowed();
      const changed = await this.alerts.transitionInTx(tx, alertId, current.state, to);
      if (!changed) throw stale();
      const history = await this.alerts.recordHistoryInTx(
        tx,
        changed,
        current.state,
        to,
        actorUserId,
        input.note,
      );
      await this.audit.recordInTx(tx, ctx, {
        action: auditAction[command],
        organizationId: ctx.organizationId,
        projectId,
        resource: { type: "alert", id: alertId },
        detailsSchemaVersion: 1,
        details: { alertId, ruleId: changed.ruleId },
      });
      if (command === "reopen") {
        // ADR-023 r7.5: notify on reopen only. Recipients follow the rule's current setting.
        await this.notifications.publishInTx(tx, ctx, {
          // One reopen = one history row; its ID is the stable notification identity.
          eventId: history.id as unknown as NotificationEventId,
          type: "alert.triggered",
          organizationId: ctx.organizationId,
          projectId,
          resource: { type: "alert", id: alertId },
          hints: rule?.recipientUserIds.length
            ? { namedRecipientUserIds: rule.recipientUserIds }
            : {},
          display: {
            title: changed.ruleName,
            body: `${changed.contractName}: the alert was reopened.`,
          },
          link: links.notifications(),
          data: {
            alertId,
            ruleId: changed.ruleId,
            ruleName: changed.ruleName,
            severity: changed.severity,
            registryEntryId: changed.registryEntryId,
            reopened: true,
          },
        });
      }
      return changed;
    });
  }
}
