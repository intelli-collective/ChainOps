import { Inject, Injectable, Logger } from "@nestjs/common";
import { m1, m5, type CorrelationId, type GitHubInstallationId } from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformError, ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { GithubInstallationsRepository } from "../infra/github-installations.repository.js";
import { repositories } from "../infra/tables/repositories.table.js";
import { WebhookDeliveriesRepository } from "../infra/webhook-deliveries.repository.js";
import { GithubSetupService } from "./github-setup.service.js";
import {
  InvalidSignatureLimiter,
  InvalidSignatureRateLimitedError,
} from "./invalid-signature-limiter.js";
import { TriggerRunService } from "./trigger-run.service.js";
import { matchesWebhookSignature } from "./webhook-signature.js";

const deliveryPattern = /^[0-9a-f-]{1,64}$/;
const eventPattern = /^[a-z_]{1,50}$/;
const githubId = z.int().positive().transform(BigInt);
const installationEvent = z.object({ installation: z.object({ id: githubId }) });
const pushEvent = installationEvent.extend({
  repository: z.object({ id: githubId }),
  ref: z.string().min(1).max(1024),
  after: z.string().regex(/^[0-9a-f]{40}$/),
  deleted: z.boolean().optional(),
  pusher: z
    .object({
      name: z.string().min(1).max(255).optional(),
      email: z.string().max(320).nullish(),
    })
    .nullish(),
});

interface WebhookInput {
  rawBody: Buffer | undefined;
  signature: string | undefined;
  delivery: string | undefined;
  event: string | undefined;
  correlationId: CorrelationId;
  sourceIp: string | undefined;
}

class InvalidWebhookSignatureError extends PlatformError {
  constructor() {
    super("M1_WEBHOOK_SIGNATURE_INVALID");
  }
}

function invalidWebhook(path: string): ValidationFailedError {
  return new ValidationFailedError([
    { path, code: "PLATFORM_VALIDATION_FAILED", message: "Malformed GitHub webhook." },
  ]);
}

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly setup: GithubSetupService,
    private readonly installs: GithubInstallationsRepository,
    private readonly deliveries: WebhookDeliveriesRepository,
    private readonly limiter: InvalidSignatureLimiter,
    private readonly triggerRun: TriggerRunService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
  ) {}

  async receive(input: WebhookInput): Promise<void> {
    const deliveryId =
      input.delivery && deliveryPattern.test(input.delivery) ? input.delivery : null;
    const event = input.event && eventPattern.test(input.event) ? input.event : null;
    const secret =
      input.rawBody && input.signature ? await this.setup.getWebhookSecret() : undefined;
    if (
      !secret ||
      !input.rawBody ||
      !matchesWebhookSignature(input.rawBody, input.signature, secret)
    ) {
      const retryAfterSeconds = await this.limiter.recordFailure(input.sourceIp);
      if (retryAfterSeconds !== undefined) {
        // Over the per-IP failure limit (ADR-018 r2.4): no metadata row, the log counts the drop.
        this.logger.warn({
          event: "github.invalid_signature_rate_limited",
          sourceIp: input.sourceIp,
        });
        throw new InvalidSignatureRateLimitedError(retryAfterSeconds);
      }
      try {
        const stored = await this.deliveries.recordInvalidSignature(event ?? "unknown", deliveryId);
        if (!stored) {
          this.logger.warn({
            event: "github.invalid_signature_metadata_dropped",
            sourceIp: input.sourceIp,
          });
        }
      } catch {
        // Diagnostic writes must not change the authentication outcome or expose request data.
        this.logger.warn({
          event: "github.invalid_signature_metadata_unavailable",
          sourceIp: input.sourceIp,
        });
      }
      throw new InvalidWebhookSignatureError();
    }

    if (!deliveryId) throw invalidWebhook("X-GitHub-Delivery");
    if (!event) throw invalidWebhook("X-GitHub-Event");

    let payload: unknown;
    try {
      payload = JSON.parse(input.rawBody.toString("utf8"));
    } catch {
      throw invalidWebhook("body");
    }
    if (!z.looseObject({}).safeParse(payload).success) throw invalidWebhook("body");

    const duplicate = await this.database.withTransaction(async (tx) => {
      if (await this.deliveries.isVerifiedInTx(tx, deliveryId)) return true;

      if (event === "push") {
        const push = pushEvent.safeParse(payload);
        if (!push.success) throw invalidWebhook("body");
        const installation = await this.installs.findActiveByGithubIdInTx(
          tx,
          push.data.installation.id,
        );
        const [repo] = installation
          ? await tx
              .select({ id: repositories.id, projectId: repositories.projectId })
              .from(repositories)
              .where(
                and(
                  eq(repositories.installationId, installation.id as GitHubInstallationId),
                  eq(repositories.githubRepoId, push.data.repository.id),
                  eq(repositories.status, "connected"),
                ),
              )
              .limit(1)
          : [];
        const isBranch = push.data.ref.startsWith("refs/heads/");
        const branch = isBranch ? push.data.ref.slice("refs/heads/".length) : undefined;
        if (
          installation &&
          repo &&
          branch === "main" &&
          !push.data.deleted &&
          push.data.after !== "0".repeat(40)
        ) {
          const scope = { organizationId: installation.organizationId, projectId: repo.projectId };
          const ctx = this.contexts.forSystem("m1.github-webhook", scope, input.correlationId);
          const claimed = await this.triggerRun.admitPushInTx(
            tx,
            { ...ctx, projectId: scope.projectId },
            {
              deliveryId,
              repositoryId: repo.id,
              branch,
              commitSha: push.data.after,
              pusherLogin: push.data.pusher?.name,
              pusherEmail: push.data.pusher?.email ?? undefined,
            },
          );
          return !claimed;
        }
        return (
          (await this.deliveries.tryInsertVerifiedInTx(tx, {
            deliveryId,
            event,
            repositoryId: repo?.id,
            branch,
            commitSha: push.data.after,
            result: repo ? "not_trigger_branch" : "unknown_repository",
          })) === null
        );
      }

      const sync = event === "installation" || event === "installation_repositories";
      const parsed = sync ? installationEvent.safeParse(payload) : undefined;
      if (parsed && !parsed.success) throw invalidWebhook("body");
      const installation = parsed?.success
        ? await this.installs.findActiveByGithubIdInTx(tx, parsed.data.installation.id)
        : undefined;
      const id = await this.deliveries.tryInsertVerifiedInTx(tx, {
        deliveryId,
        event,
        result: installation ? "accepted" : "not_trigger_event",
      });
      if (!id) return true;
      if (installation) {
        await this.queue.sendInTx(
          tx,
          "m1.process-github-event",
          {
            v: 1,
            correlationId: input.correlationId,
            actor: { kind: "system", component: "m1.github-webhook" },
            orgId: installation.organizationId,
            webhookDeliveryId: id,
          },
          { singletonKey: id },
        );
      }
      return false;
    });
    if (duplicate) await this.deliveries.recordDuplicate(deliveryId);
  }
}
