import { Inject, Injectable } from "@nestjs/common";
import {
  links,
  m4,
  m5,
  NOTIFICATION_DATA_SCHEMAS,
  type CallContext,
  type NotificationEventId,
  type PolicyEvaluationId,
  type RunOutcome,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";

type FinalizedRun = typeof pipelineRuns.$inferSelect;

@Injectable()
export class FinalizeRunService {
  constructor(
    @Inject(m4.GOVERNANCE_SERVICE) private readonly governance: m4.GovernanceService,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
  ) {}

  /** Called only after the outcome CAS wins, inside that same transaction. */
  async inTx(
    tx: Tx,
    ctx: CallContext,
    run: FinalizedRun,
    outcome: RunOutcome,
    policyEvaluationId: PolicyEvaluationId | null,
  ): Promise<void> {
    await this.governance.onRunFinalizedInTx(tx, ctx, {
      runId: run.id,
      projectId: run.projectId,
      runNumber: run.runNumber,
      outcome,
      branch: run.branch,
      triggeredByUserId: run.triggeredByUserId,
      policyEvaluationId,
    });
    if (outcome === "passed" || outcome === "cancelled" || run.triggeredByUserId === null) return;
    const data = NOTIFICATION_DATA_SCHEMAS["run.failed"].parse({
      runId: run.id,
      runNumber: run.runNumber,
      outcome,
      branch: run.branch,
      commitSha: run.commitSha,
      trigger: run.trigger,
    });
    await this.notifications.publishInTx(tx, ctx, {
      // One immutable outcome event per run; M5 additionally deduplicates recipients.
      eventId: run.id as unknown as NotificationEventId,
      type: "run.failed",
      organizationId: ctx.organizationId,
      projectId: run.projectId,
      resource: { type: "run", id: run.id },
      hints: { authorUserId: run.triggeredByUserId },
      display: { title: `Run #${run.runNumber} failed`, body: `Outcome: ${outcome}` },
      // OPEN (lead + M5, also R158-04): links.run requires orgSlug, but C-003/ctx
      // expose only organizationId. Keep this known producer integration gap visible;
      // resolving the slug requires the owners' contract decision, outside #174.
      link: links.run(ctx.organizationId, run.projectId, run.runNumber),
      data,
    });
  }
}
