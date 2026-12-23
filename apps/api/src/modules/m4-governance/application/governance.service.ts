import {
  links,
  m1,
  type m4,
  m5,
  type CallContext,
  type RunId,
  type Tx as ContractTx,
} from "@chainops/contracts";
import { Inject, Injectable } from "@nestjs/common";
import type { Tx } from "../../../platform/db/database.service.js";
import {
  ConsistencyError,
  PlatformError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import { initialApproval, mayEnterApproval } from "../domain/approval-initialization.js";
import { GovernanceRepository } from "../infra/governance.repository.js";
import { runApprovals } from "../infra/tables/run-approvals.table.js";
import { runGovernance } from "../infra/tables/run-governance.table.js";
import { governanceView } from "./governance-view.js";
import { runNotificationEventId } from "./run-notification-event-id.js";

const noEntry: m4.RunFinalizedResult = {
  approvalEntryCreated: false,
  approvalStatus: null,
  approvalSource: null,
};

@Injectable()
export class GovernanceService implements m4.GovernanceService {
  constructor(
    private readonly governance: GovernanceRepository,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly projects: m5.ProjectLifecycleService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
  ) {}

  async onRunFinalizedInTx(
    tx: ContractTx,
    ctx: CallContext,
    summary: m4.RunFinalizedSummary,
  ): Promise<m4.RunFinalizedResult> {
    const actor = ctx.actor;
    if (
      ctx.projectId !== summary.projectId ||
      actor.kind !== "system" ||
      (actor.component !== "m1.run-executor" && actor.component !== "m1.orphan-sweeper")
    ) {
      throw new ConsistencyError("runFinalized called by a context it never allows");
    }
    if (!mayEnterApproval(summary.outcome, summary.branch)) return noEntry;
    try {
      return await this.initialize(tx as Tx, ctx, summary);
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
  }

  private async initialize(
    tx: Tx,
    ctx: CallContext,
    summary: m4.RunFinalizedSummary,
  ): Promise<m4.RunFinalizedResult> {
    const { projectId, runId, policyEvaluationId, runNumber } = summary;
    const active = await this.projects.assertProjectActiveInTx(tx, ctx, projectId);
    if (!active.ok && active.error.code !== "M5_PROJECT_ARCHIVED")
      throw new ConsistencyError("project-active check failed with an unexpected error code");
    // M1's outcome can still be uncommitted. C-007 verifies the immutable run identity and scope.
    const run = (await this.runs.getRunSummaries(ctx, [runId])).get(runId);
    if (
      !run ||
      run.projectId !== projectId ||
      run.branch !== summary.branch ||
      run.runNumber !== runNumber ||
      run.triggeredByUserId !== summary.triggeredByUserId ||
      (run.outcome !== null && run.outcome !== summary.outcome) ||
      policyEvaluationId === null
    ) {
      throw new ConsistencyError("the finalized run no longer matches its own summary");
    }
    const [bound] = await this.governance.stageEvidence(tx, projectId, [runId], policyEvaluationId);
    if (!bound) throw new ConsistencyError("no stage evidence bound for this policy evaluation");
    const existing = async () => {
      const [saved] = await this.governance.findEntryInTx(tx, projectId, runId);
      if (!saved) return undefined;
      const { view } = governanceView({ ...run, outcome: summary.outcome }, saved);
      return {
        approvalEntryCreated: true,
        approvalStatus: view.approvalStatus,
        approvalSource: view.approvalSource,
      };
    };
    const prior = await existing();
    if (prior) return prior;

    const initial = initialApproval(bound.decision, bound.requireHumanApproval, !active.ok);
    if (!initial) return noEntry;
    const decidedAt = initial.source === "system" ? new Date() : null;
    const [created] = await tx
      .insert(runGovernance)
      .values({
        runId,
        projectId,
        approvalStatus: initial.status,
        approvalSource: initial.source,
        currentPolicyEvaluationId: policyEvaluationId,
        decidedAt,
      })
      .onConflictDoNothing({ target: runGovernance.runId })
      .returning({ id: runGovernance.runId });
    if (!created) {
      const winner = await existing();
      if (!winner) throw new ConsistencyError("lost the insert race but found no winning row");
      return winner;
    }

    const resource = { type: "run", id: runId } as const;
    if (decidedAt) {
      await tx.insert(runApprovals).values({
        runId,
        projectId,
        decision: "approved",
        source: "system",
        isSelfApproval: false,
        policyVersionId: bound.versionId,
        createdAt: decidedAt,
      });
      await this.audit.recordInTx(
        tx,
        { ...ctx, actor: { kind: "system", component: "m4.auto-approval" } },
        {
          action: "m4.run.auto_approved",
          resource,
          organizationId: ctx.organizationId,
          projectId,
          detailsSchemaVersion: 1,
          operationKey: runId,
          details: {
            runId,
            runNumber,
            policyVersionId: bound.versionId,
            policyVersion: bound.version,
            text: `automatic approval — human approval disabled by policy version ${bound.version}`,
          },
        },
      );
    } else {
      await this.notifications.publishInTx(tx, ctx, {
        eventId: runNotificationEventId("run.awaiting_approval", runId),
        type: "run.awaiting_approval",
        organizationId: ctx.organizationId,
        projectId,
        resource,
        hints:
          summary.triggeredByUserId === null ? {} : { authorUserId: summary.triggeredByUserId },
        display: { title: "Run awaiting approval", body: `Run #${runNumber} is ready for review.` },
        // C-010 has no org slug. Use the existing inbox until the lead approves slug resolution.
        link: links.notifications(),
        data: {
          runId,
          runNumber,
          policyVersion: bound.version,
          policyDecision: bound.decision === "review_required" ? "review_required" : "allowed",
          reviewReasons: bound.reasons,
        },
      });
    }
    return {
      approvalEntryCreated: true,
      approvalStatus: initial.status,
      approvalSource: initial.source,
    };
  }

  async getRunGovernance(
    ctx: CallContext,
    runIds: ReadonlyArray<RunId>,
  ): Promise<ReadonlyMap<RunId, m4.RunGovernanceView>> {
    if (ctx.projectId === undefined || runIds.length === 0) return new Map();
    try {
      return await this.read(ctx, ctx.projectId, [...new Set(runIds)]);
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
  }

  private async read(
    ctx: CallContext,
    projectId: NonNullable<CallContext["projectId"]>,
    runIds: ReadonlyArray<RunId>,
  ) {
    if ((await this.projects.getLifecycle(ctx, projectId)) === "deleted") return new Map();
    // Read governance first so a concurrently finalized run cannot appear approved
    // alongside an earlier, still-unfinalized C-007 snapshot.
    const entries = new Map(
      (await this.governance.findEntries(projectId, runIds)).map((row) => [row.entry.runId, row]),
    );
    const summaries = await this.runs.getRunSummaries(ctx, runIds);
    const known = runIds.filter((id) => summaries.get(id)?.projectId === projectId);
    const stages = new Map(
      (
        await this.governance.readStageEvidence(
          projectId,
          known.filter((id) => !entries.has(id)),
        )
      ).map((stage) => [stage.runId, stage]),
    );
    return new Map<RunId, m4.RunGovernanceView>(
      known.map((id) => {
        const entry = entries.get(id);
        if (entry) return [id, governanceView(summaries.get(id)!, entry).view];
        const stage = stages.get(id);
        return [
          id,
          {
            runId: id,
            approvalStatus: null,
            approvalSource: null,
            policyDecision: stage?.decision ?? null,
            policyVersion: stage?.version ?? null,
            sepoliaEligible: false,
            localEligible: false,
            closedByReevaluation: false,
            decidedAt: null,
            decidedByUserId: null,
          },
        ];
      }),
    );
  }
}
