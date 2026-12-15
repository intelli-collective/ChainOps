// What happens in the transaction that writes a run's outcome (ADR-022 rule 3.1, ADR-026 rule 12):
// M4 gets the finished run and decides about an approval entry. Both calls take the caller's
// transaction, so the outcome and its consequences commit together or not at all.
import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  links,
  m4,
  m5,
  RUN_FAILED_OUTCOME_VALUES,
  type CallContext,
  type CommitSha,
  type ExecuteRunPayload,
  type PolicyEvaluationId,
  type RunOutcome,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { runFailedEventId } from "../domain/run-failed-event-id.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";

type RunKey = Pick<ExecuteRunPayload, "projectId" | "runId">;

@Injectable()
export class RunFinalizeService {
  private readonly logger = new Logger(RunFinalizeService.name);

  constructor(
    private readonly execution: RunExecutionRepository,
    @Inject(m4.GOVERNANCE_SERVICE) private readonly governance: m4.GovernanceService,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
  ) {}

  /** Call once, in the transaction that wrote `outcome`; never for Cleanup or a lost race. */
  async finalizeInTx(
    tx: Tx,
    ctx: CallContext,
    run: RunKey,
    outcome: RunOutcome,
    policyEvaluationId: PolicyEvaluationId | null,
  ): Promise<void> {
    const facts = await this.execution.findFinalizeFactsInTx(tx, run);
    if (!facts) throw new UnavailableError("database");
    await this.governance.onRunFinalizedInTx(tx, ctx, {
      runId: run.runId,
      projectId: run.projectId,
      runNumber: facts.runNumber,
      outcome,
      branch: facts.branch,
      triggeredByUserId: facts.triggeredByUserId,
      policyEvaluationId,
    });

    const failed = RUN_FAILED_OUTCOME_VALUES.find((value) => value === outcome);
    if (failed === undefined) return;
    if (facts.commitSha === null) {
      // ASSUMPTION: a run always has a commit by the time it fails. If not, no notice is sent
      // (the schema requires one) and this line is the only trace.
      this.logger.warn({ event: "run.failed_not_announced", runId: run.runId });
      return;
    }
    await this.notifications.publishInTx(tx, ctx, {
      eventId: runFailedEventId(run.runId),
      type: "run.failed",
      organizationId: ctx.organizationId,
      projectId: run.projectId,
      resource: { type: "run", id: run.runId },
      // An unmatched pusher has no author, so M5 finds nobody to tell.
      hints: { authorUserId: facts.triggeredByUserId },
      display: { title: "Run failed", body: `Run #${facts.runNumber} on ${facts.branch} failed.` },
      link: links.notifications(),
      data: {
        runId: run.runId,
        runNumber: facts.runNumber,
        outcome: failed,
        branch: facts.branch,
        commitSha: facts.commitSha as CommitSha,
        trigger: facts.trigger,
      },
    });
  }
}
