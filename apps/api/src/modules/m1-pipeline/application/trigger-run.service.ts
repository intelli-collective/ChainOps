import { m1, m5, type CallContext, type ProjectId, type RepositoryId } from "@chainops/contracts";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { PipelineConfigRepository } from "../infra/pipeline-config.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { WebhookDeliveriesRepository } from "../infra/webhook-deliveries.repository.js";

interface ReleasePush {
  readonly deliveryId: string;
  readonly repositoryId: RepositoryId;
  readonly branch: "main";
  readonly commitSha: string;
  readonly pusherLogin: string | undefined;
  readonly pusherEmail: string | undefined;
}

@Injectable()
export class TriggerRunService {
  private readonly logger = new Logger(TriggerRunService.name);

  constructor(
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly lifecycle: m5.ProjectLifecycleService,
    @Inject(m5.MEMBERS_DIRECTORY) private readonly members: m5.MembersDirectory,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    private readonly config: ConfigService,
    private readonly configurations: PipelineConfigRepository,
    private readonly runs: RunsRepository,
    private readonly deliveries: WebhookDeliveriesRepository,
  ) {}

  /** Returns false when another transaction already claimed the verified delivery. */
  async admitPushInTx(
    tx: Tx,
    ctx: CallContext & { readonly projectId: ProjectId },
    push: ReleasePush,
  ): Promise<boolean> {
    const delivery = await this.deliveries.tryInsertVerifiedInTx(tx, {
      deliveryId: push.deliveryId,
      event: "push",
      repositoryId: push.repositoryId,
      branch: push.branch,
      commitSha: push.commitSha,
      result: "accepted",
    });
    if (!delivery) return false;

    const project = await this.lifecycle.assertProjectActiveInTx(tx, ctx, ctx.projectId);
    if (!project.ok) {
      await this.deliveries.recordAdmissionRefusalInTx(
        tx,
        delivery,
        project.error.code === "M5_PROJECT_ARCHIVED" ? "project_archived" : "project_deleted",
      );
      return true;
    }

    if (!this.config.getOrThrow<boolean>("CHAINOPS_RUNS_ENABLED")) {
      await this.deliveries.recordAdmissionRefusalInTx(tx, delivery, "runs_disabled");
      return true;
    }

    const limit = this.config.getOrThrow<number>("CHAINOPS_RUNS_PER_ORG_PER_DAY");
    if (limit > 0 && (await this.runs.countOrgRunsTodayInTx(tx, ctx)) >= limit) {
      await this.deliveries.recordAdmissionRefusalInTx(tx, delivery, "quota_exceeded");
      return true;
    }

    const config = await this.configurations.findLatestInTx(tx, ctx.projectId);
    if (!config) {
      this.logger.warn({
        event: "github.push_pipeline_config_missing",
        correlationId: ctx.correlationId,
        projectId: ctx.projectId,
      });
      throw new UnavailableError("database");
    }

    const triggeredByUserId = push.pusherEmail
      ? await this.members.findProjectMemberByEmailInTx(tx, ctx, ctx.projectId, push.pusherEmail)
      : null;
    const runId = await this.runs.insertPushInTx(tx, ctx, {
      branch: push.branch,
      commitSha: push.commitSha,
      configVersionId: config.id,
      githubPusherLogin: push.pusherLogin ?? null,
      triggeredByUserId,
    });
    if (!runId) throw new UnavailableError("database");

    await this.queue.sendInTx(
      tx,
      "m1.execute-run",
      {
        v: 1,
        correlationId: ctx.correlationId,
        actor: { kind: "system", component: "m1.run-executor" },
        orgId: ctx.organizationId,
        projectId: ctx.projectId,
        runId,
      },
      { singletonKey: runId },
    );
    return true;
  }
}
