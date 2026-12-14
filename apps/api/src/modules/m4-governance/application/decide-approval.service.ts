import {
  links,
  m1,
  type m4,
  m5,
  type CallContext,
  type IsoUtcString,
  type PermissionDenyReason,
  type Result,
} from "@chainops/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { PlatformError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { GovernanceRepository } from "../infra/governance.repository.js";
import { governanceView } from "./governance-view.js";
import { runNotificationEventId } from "./run-notification-event-id.js";

type DecisionResult = Result<m4.ApprovalDecisionRecord, PermissionDenyReason>;
type Refusal = m5.AuditEventInput<"m4.run.approval_refused">;

function runNotFound(): DecisionResult {
  return fail("notFound", "PLATFORM_NOT_FOUND", "Not found, or you don't have access.");
}

@Injectable()
export class DecideApprovalService implements m4.ApprovalService {
  constructor(
    private readonly database: DatabaseService,
    private readonly governance: GovernanceRepository,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly projects: m5.ProjectLifecycleService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
  ) {}

  async decideRun(ctx: CallContext, input: m4.DecideRunInput): Promise<DecisionResult> {
    if (!ctx.projectId || ctx.actor.kind !== "user") return runNotFound();
    const { projectId, organizationId } = ctx;
    const visible = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId,
      projectId,
    });
    if (!visible.allowed) return runNotFound();
    const run = (await this.runs.getRunSummaries(ctx, [input.runId])).get(input.runId);
    if (!run || run.projectId !== projectId || run.runId !== input.runId) return runNotFound();

    let refusal: Refusal | undefined;
    try {
      const result = await this.database.withTransaction((tx) =>
        this.decideInTx(tx, ctx, run, input, (event) => {
          refusal = event;
        }),
      );
      if (refusal) await this.audit.recordStandalone(ctx, refusal);
      return result;
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
  }

  private async decideInTx(
    tx: Tx,
    ctx: CallContext,
    run: m1.RunSummary,
    input: m4.DecideRunInput,
    recordRefusal: (audit: Refusal) => void,
  ): Promise<DecisionResult> {
    const { projectId, runId, runNumber } = run;
    if (ctx.actor.kind !== "user") return runNotFound();
    const reviewerUserId = ctx.actor.userId;
    const organizationId = ctx.organizationId;
    const resource = { type: "run", id: runId } as const;
    const auditBase = { organizationId, projectId, resource, detailsSchemaVersion: 1 };
    const runRef = { runId, runNumber };
    const refuse = (reason: PermissionDenyReason) => {
      recordRefusal({
        ...auditBase,
        action: "m4.run.approval_refused",
        details: { ...runRef, attemptedDecision: input.decision, reason },
      });
    };

    // Keep project lifecycle, then governance entry in lock order. Read the projection after
    // acquiring the lock so a waiting transaction sees the committed winner and its decision.
    const active = await this.projects.assertProjectActiveInTx(tx, ctx, projectId);
    if (!active.ok) {
      if (active.error.code !== "M5_PROJECT_ARCHIVED") return runNotFound();
      refuse("PROJECT_ARCHIVED");
      return fail("conflict", active.error.code, active.error.message);
    }
    const locked = await this.governance.lockEntryInTx(tx, projectId, runId);
    if (run.branch !== "main") {
      return fail("ineligible", "M4_NOT_RELEASE_BRANCH", "Only runs on main can be approved.");
    }
    if (!locked) {
      const evaluations = await this.governance.stageEvidence(tx, projectId, [runId]);
      if (evaluations.length > 1) throw new UnavailableError("database");
      if (evaluations[0]?.decision === "blocked") {
        return fail("ineligible", "M4_POLICY_BLOCKED", "The release policy blocks this run.");
      }
      return fail("ineligible", "M4_NO_APPROVAL_ENTRY", "This run is not waiting for approval.");
    }
    const rows = await this.governance.findEntryInTx(tx, projectId, runId);
    const [evidence] = rows;
    if (rows.length !== 1 || !evidence || evidence.entry.rowVersion !== locked.rowVersion) {
      throw new UnavailableError("database");
    }
    const { view } = governanceView(run, evidence);
    const { versionId } = evidence;
    if (!versionId || view.policyVersion === null) throw new UnavailableError("database");
    if (view.closedByReevaluation) {
      return fail("ineligible", "M4_POLICY_BLOCKED", `Blocked by policy v${view.policyVersion}.`);
    }
    if (view.approvalSource === "human") {
      return fail("conflict", "M4_ALREADY_DECIDED", `This run was already ${view.approvalStatus}.`);
    }

    const permission = await this.permissions.can(
      ctx,
      "run.approve",
      { ...resource, projectId, organizationId },
      { runInitiatorUserId: run.triggeredByUserId },
    );
    if (!permission.allowed) {
      switch (permission.reason) {
        case "PROJECT_ARCHIVED":
          refuse(permission.reason);
          return fail("conflict", "M5_PROJECT_ARCHIVED", "This project is archived and read-only.");
        case "ROLE_INSUFFICIENT":
        case "NOT_ON_APPROVER_LIST":
        case "SELF_APPROVAL_DISABLED":
          refuse(permission.reason);
          return fail("denied", "M4_APPROVAL_NOT_ALLOWED", "You may not decide this run.", [
            { code: permission.reason, message: "You may not decide this run." },
          ]);
        default:
          return runNotFound();
      }
    }
    const isSelfApproval = run.triggeredByUserId === reviewerUserId;
    if (isSelfApproval !== (permission.isSelfApproval === true)) {
      throw new UnavailableError("database");
    }

    const reason = input.reason?.trim();
    const note = input.note?.trim() || undefined;
    const rejected = input.decision === "reject";
    if (rejected && (!reason || !/[^\p{White_Space}]/u.test(reason))) {
      return fail("invalidInput", "M4_REASON_REQUIRED", "Enter a reason for rejecting.");
    }
    if (note?.includes("\0") || reason?.includes("\0") || (rejected ? note : reason)) {
      return fail("invalidInput", "PLATFORM_VALIDATION_FAILED", "Some fields need attention.");
    }

    const approvalStatus = rejected ? "rejected" : "approved";
    const decidedAt = new Date();
    const approvalRecordId = await this.governance.appendHumanDecisionInTx(tx, locked.rowVersion, {
      ...runRef,
      projectId,
      decision: approvalStatus,
      reviewerUserId,
      isSelfApproval,
      policyVersionId: versionId,
      createdAt: decidedAt,
      note,
      reason: rejected ? reason : undefined,
    });

    const auditDecision = {
      ...auditBase,
      operationKey: runId,
    };
    const details = {
      ...runRef,
      source: "human",
      isSelfApproval,
      previousState: view.approvalSource === "system" ? "approved_system" : "pending_approval",
      policyVersion: view.policyVersion,
    } as const;
    const notificationBase = {
      organizationId,
      projectId,
      resource,
      hints: {
        actorUserId: reviewerUserId,
        ...(run.triggeredByUserId === null ? {} : { authorUserId: run.triggeredByUserId }),
      },
      link: links.notifications(),
    } as const;
    const notificationData = { ...runRef, decidedByUserId: reviewerUserId };
    if (rejected && reason) {
      await this.audit.recordInTx(tx, ctx, {
        ...auditDecision,
        action: "m4.run.rejected",
        details: { ...details, reason },
      });
      await this.notifications.publishInTx(tx, ctx, {
        ...notificationBase,
        eventId: runNotificationEventId("run.rejected", runId),
        type: "run.rejected",
        display: { title: "Run rejected", body: `Run #${runNumber} was rejected.` },
        data: { ...notificationData, reason },
      });
    } else {
      const optionalNote = note === undefined ? {} : { note };
      await this.audit.recordInTx(tx, ctx, {
        ...auditDecision,
        action: "m4.run.approved",
        details: { ...details, ...optionalNote },
      });
      await this.notifications.publishInTx(tx, ctx, {
        ...notificationBase,
        eventId: runNotificationEventId("run.approved", runId),
        type: "run.approved",
        display: { title: "Run approved", body: `Run #${runNumber} was approved.` },
        data: { ...notificationData, ...optionalNote },
      });
    }
    if (isSelfApproval) {
      await this.audit.recordInTx(tx, ctx, {
        ...auditDecision,
        action: "m4.run.self_approval_used",
        details: { ...runRef, decision: approvalStatus },
      });
    }
    return ok({
      approvalRecordId,
      runId,
      approvalStatus,
      approvalSource: "human",
      reviewerUserId,
      isSelfApproval,
      policyVersionId: versionId,
      decidedAt: decidedAt.toISOString() as IsoUtcString,
    });
  }
}
