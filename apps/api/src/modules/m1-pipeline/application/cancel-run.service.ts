// POST /projects/{projectId}/runs/{runNumber}/cancel (#241). ADR-026 r1.5: a Queued run is
// cancelled directly, in this transaction; a Running run only records the request, and the
// worker's stage loop plus the m1.cancel-run job (killing the container) decide the outcome.
import { Inject, Injectable } from "@nestjs/common";
import { m1, m5, type CallContext, type ProjectId, type Result } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { RunFinalizeService } from "./run-finalize.service.js";
import { notFound, toRunSummary, toStageView, type RunDetail } from "./run-read.service.js";

@Injectable()
export class CancelRunService {
  constructor(
    private readonly database: DatabaseService,
    private readonly runs: RunsRepository,
    private readonly finalize: RunFinalizeService,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
  ) {}

  async cancelRun(
    ctx: CallContext,
    projectId: ProjectId,
    runNumber: number,
  ): Promise<Result<RunDetail>> {
    if (ctx.actor.kind !== "user") throw new ForbiddenError("ROLE_INSUFFICIENT");

    const run = await this.database.withTransaction((tx) =>
      this.runs.findByNumberInTx(tx, projectId, runNumber),
    );
    if (!run) return notFound();
    await this.permissions.assertCan(ctx, "run.cancel", {
      type: "run",
      id: run.id,
      organizationId: ctx.organizationId,
      projectId,
    });

    const actorUserId = ctx.actor.userId;
    const outcome = await this.database.withTransaction(async (tx) => {
      // K6 (Permission-Catalogue row 22): run.cancel mutates the project and is refused on an
      // archived one, same as trigger-run.service.ts's admission check.
      const active = await this.lifecycle.assertProjectActiveInTx(tx, ctx, projectId);
      if (!active.ok) return { kind: "archived" as const, error: active.error };

      const result = await this.runs.cancelInTx(tx, projectId, runNumber, actorUserId);
      if (result.kind === "not_found" || result.kind === "already_finished") return result;
      if (result.kind === "cancel_requested" && result.alreadyRequested) return result;

      await this.audit.recordInTx(tx, ctx, {
        action: "m1.run.cancelled",
        resource: { type: "run", id: result.run.id },
        organizationId: ctx.organizationId,
        projectId,
        details: {
          runId: result.run.id,
          runNumber: result.run.runNumber,
          reason: "user" as const,
          statusAtCancel: result.kind === "queued_cancelled" ? "queued" : "running",
        },
        detailsSchemaVersion: 1,
      });

      if (result.kind === "queued_cancelled") {
        await this.finalize.finalizeInTx(
          tx,
          ctx,
          { projectId, runId: result.run.id },
          "cancelled",
          null,
        );
      } else {
        await this.queue.sendInTx(
          tx,
          "m1.cancel-run",
          {
            v: 1,
            correlationId: ctx.correlationId,
            actor: { kind: "user", userId: actorUserId },
            orgId: ctx.organizationId,
            projectId,
            runId: result.run.id,
            reason: "user",
          },
          { singletonKey: `cancel:${result.run.id}` },
        );
      }
      return result;
    });

    if (outcome.kind === "archived") {
      return fail("conflict", outcome.error.code, outcome.error.message);
    }
    if (outcome.kind === "not_found") return notFound();
    if (outcome.kind === "already_finished") {
      return fail("conflict", "M1_RUN_NOT_CANCELLABLE", "This run has already finished.");
    }
    const stages = await this.database.withTransaction((tx) =>
      this.runs.stagesInTx(tx, projectId, outcome.run.id),
    );
    return ok({ ...toRunSummary(outcome.run), stages: stages.map(toStageView) });
  }
}
