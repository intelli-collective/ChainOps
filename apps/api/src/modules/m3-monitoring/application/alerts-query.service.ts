import { Inject, Injectable } from "@nestjs/common";
import {
  m5,
  type AlertId,
  type AlertState,
  type CallContext,
  type ProjectId,
  type UserId,
} from "@chainops/contracts";
import type { z } from "zod";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { toProblem } from "../../../platform/errors/result.js";
import { AlertsRepository, type AlertRow } from "../infra/alerts.repository.js";
import type { alertDetail, alertsPage, alertView } from "../http/alerts.schema.js";
import { allowedAlertCommands } from "../domain/alert-transition.js";
const notFound = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Alert not found." });
function view(row: AlertRow): z.infer<typeof alertView> {
  return {
    id: row.id,
    ruleId: row.ruleId,
    ruleVersion: row.ruleVersion,
    registryEntryId: row.registryEntryId,
    ruleName: row.ruleName,
    contractName: row.contractName,
    contractAddress: row.contractAddress,
    type: row.type,
    eventSignature: row.eventSignature,
    severity: row.severity,
    state: row.state,
    occurrences: row.occurrences.toString(),
    firstTriggeredAt: row.firstTriggeredAt.toISOString(),
    lastTriggeredAt: row.lastTriggeredAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}
@Injectable()
export class AlertsQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly alerts: AlertsRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.MEMBERS_DIRECTORY) private readonly members: m5.MembersDirectory,
  ) {}
  private async assertView(ctx: CallContext, projectId: ProjectId) {
    if (
      ctx.projectId !== projectId ||
      !(
        await this.permissions.can(ctx, "project.view", {
          type: "project",
          id: projectId,
          organizationId: ctx.organizationId,
          projectId,
        })
      ).allowed
    )
      throw notFound();
  }
  async list(
    ctx: CallContext,
    projectId: ProjectId,
    limit: number,
    cursor?: AlertId,
    state?: AlertState,
  ): Promise<z.infer<typeof alertsPage>> {
    await this.assertView(ctx, projectId);
    const rows = await this.database.withTransaction((tx) =>
      this.alerts.pageInTx(tx, projectId, limit + 1, cursor, state),
    );
    return {
      items: rows.slice(0, limit).map(view),
      nextCursor: rows.length > limit ? rows[limit - 1]!.id : null,
    };
  }
  async get(
    ctx: CallContext,
    projectId: ProjectId,
    id: AlertId,
  ): Promise<z.infer<typeof alertDetail>> {
    await this.assertView(ctx, projectId);
    const { row, windows, history, reopenBlocked } = await this.database.withTransaction(
      async (tx) => {
        const row = await this.alerts.getInTx(tx, projectId, id);
        if (!row) throw notFound();
        return {
          row,
          windows: await this.alerts.windowsInTx(tx, id, 51),
          history: await this.alerts.historyInTx(tx, id, 51),
          // Same refusal as the reopen command: a newer alert of this rule is still unresolved.
          reopenBlocked:
            row.state === "resolved" && (await this.alerts.otherUnresolvedInTx(tx, row)),
        };
      },
    );
    // Names come from M5 (C-005); removed members keep their entry without a name.
    const names = await this.members.getUserSummaries(ctx, [
      ...new Set(history.map((h) => h.actorUserId)),
    ] as UserId[]);
    // Hide what the member cannot do (ADR-027 r5): archive and role both remove the actions.
    const canHandle = (
      await this.permissions.can(ctx, "alert.handle", {
        type: "project",
        id: projectId,
        organizationId: ctx.organizationId,
        projectId,
      })
    ).allowed;
    return {
      ...view(row),
      allowedCommands: canHandle
        ? allowedAlertCommands(row.state).filter((c) => !(c === "reopen" && reopenBlocked))
        : [],
      history: history.slice(0, 50).map((h) => ({
        fromState: h.fromState,
        toState: h.toState,
        note: h.note,
        actorDisplayName: names.get(h.actorUserId)?.displayName ?? null,
        at: h.createdAt.toISOString(),
      })),
      historyLimited: history.length > 50,
      windows: windows.slice(0, 50).map((w) => ({
        start: w.windowStart.toISOString(),
        end: w.windowEnd.toISOString(),
        observedCount: w.observedCount.toString(),
        invalidatedAt: w.invalidatedAt?.toISOString() ?? null,
      })),
      windowsLimited: windows.length > 50,
    };
  }
}
