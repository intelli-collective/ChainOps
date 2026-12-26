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
import {
  ConsistencyError,
  PlatformError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { GovernanceRepository } from "../infra/governance.repository.js";
import { governanceView } from "./governance-view.js";
import { runNotificationEventId } from "./run-notification-event-id.js";

type DecisionResult = Result<m4.ApprovalDecisionRecord, PermissionDenyReason>;
type Refusal = m5.AuditEventInput<"m4.run.approval_refused">;

/** Thrown inside the transaction so a refusal rolls back everything, including the key claim. */
class DecisionRefused extends Error {
  constructor(readonly result: DecisionResult) {
    super("decision refused");
  }
}

const DECIDE_OPERATION = "m4.decide-run";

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
    @Inject(m5.IDEMPOTENCY_STORE) private readonly idempotency: m5.IdempotencyStore,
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
      // A refusal is thrown out of the transaction, so a refused request leaves no claim, lock
      // effect or other write behind; only the standalone refusal audit remains (C-012).
      const result = await this.database
        .withTransaction(async (tx) => {
          const decided = await this.decideInTx(tx, ctx, run, input, (event) => {
            refusal = event;
          });
          if (!decided.ok) throw new DecisionRefused(decided);
          return decided;
        })
        .catch((error: unknown) => {
          if (error instanceof DecisionRefused) return error.result;
          throw error;
        });
      if (refusal) await this.audit.recordStandalone(ctx, refusal);
      return result;
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
  }

  private refusePermission(
    reason: PermissionDenyReason,
    refuse: (reason: PermissionDenyReason) => void,
  ): DecisionResult {
    switch (reason) {
      case "PROJECT_ARCHIVED":
        refuse(reason);
        return fail("conflict", "M5_PROJECT_ARCHIVED", "This project is archived and read-only.");
      case "ROLE_INSUFFICIENT":
      case "NOT_ON_APPROVER_LIST":
      case "SELF_APPROVAL_DISABLED":
        refuse(reason);
        return fail("denied", "M4_APPROVAL_NOT_ALLOWED", "You may not decide this run.", [
          { code: reason, message: "You may not decide this run." },
        ]);
      default:
        return runNotFound();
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

    // C-039: claim the key under the T-26 lock, so same-key retries and other decisions on this run
    // queue behind one another. `rows` below reads the committed winner after the lock.
    const reasonText = input.reason?.trim();
    const noteText = input.note?.trim();
    const command = {
      requestKey: input.requestKey,
      operation: DECIDE_OPERATION,
      organizationId,
      projectId,
      resource,
      payload: {
        decision: input.decision,
        note: noteText || null,
        reason: reasonText || null,
      },
    };
    const claim = await this.idempotency.claimInTx(tx, ctx, command);
    if (claim.kind === "reused") {
      return fail(
        "invalidInput",
        "PLATFORM_IDEMPOTENCY_KEY_REUSED",
        "Idempotency-Key was used for a different request",
      );
    }
    if (claim.kind === "in_progress") {
      return fail(
        "conflict",
        "PLATFORM_IDEMPOTENCY_IN_PROGRESS",
        "Still working on your previous request.",
      );
    }
    if (claim.kind === "replay") {
      // Authorization is current, not remembered: a replay needs `run.approve` now.
      const current = await this.permissions.can(
        ctx,
        "run.approve",
        { ...resource, projectId, organizationId },
        { runInitiatorUserId: run.triggeredByUserId },
      );
      if (!current.allowed) return this.refusePermission(current.reason, refuse);
      // ASSUMPTION: the stored response is the ApprovalDecisionRecord this method returned.
      return ok(claim.response as m4.ApprovalDecisionRecord);
    }
    if (run.branch !== "main") {
      return fail("ineligible", "M4_NOT_RELEASE_BRANCH", "Only runs on main can be approved.");
    }
    if (!locked) {
      const evaluations = await this.governance.stageEvidence(tx, projectId, [runId]);
      if (evaluations.length > 1) {
        throw new ConsistencyError("more than one stage evidence row for this run");
      }
      if (evaluations[0]?.decision === "blocked") {
        return fail("ineligible", "M4_POLICY_BLOCKED", "The release policy blocks this run.");
      }
      return fail("ineligible", "M4_NO_APPROVAL_ENTRY", "This run is not waiting for approval.");
    }
    const rows = await this.governance.findEntryInTx(tx, projectId, runId);
    const [evidence] = rows;
    if (rows.length !== 1 || !evidence || evidence.entry.rowVersion !== locked.rowVersion) {
      throw new ConsistencyError("the locked governance entry vanished or changed under lock");
    }
    const { view } = governanceView(run, evidence);
    const { versionId } = evidence;
    if (!versionId || view.policyVersion === null) {
      throw new ConsistencyError("a locked governance entry has no policy version");
    }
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
    if (!permission.allowed) return this.refusePermission(permission.reason, refuse);
    const isSelfApproval = run.triggeredByUserId === reviewerUserId;
    if (isSelfApproval !== (permission.isSelfApproval === true)) {
      throw new ConsistencyError("self-approval flag disagreed with the permission check");
    }

    const reason = reasonText;
    const note = noteText || undefined;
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
    const record: m4.ApprovalDecisionRecord = {
      approvalRecordId,
      runId,
      approvalStatus,
      approvalSource: "human",
      reviewerUserId,
      isSelfApproval,
      policyVersionId: versionId,
      decidedAt: decidedAt.toISOString() as IsoUtcString,
    };
    // Same transaction as the decision, audit and notification: all commit or none does.
    const completed = await this.idempotency.completeInTx(tx, ctx, input.requestKey, record);
    // C-012 promises the original success on replay. If T-12 cannot retain it, the decision
    // and its effects must roll back too, so the same request key can safely retry.
    if (!completed) throw new UnavailableError("database");
    return ok(record);
  }
}
