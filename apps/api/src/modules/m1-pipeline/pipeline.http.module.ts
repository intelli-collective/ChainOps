import { Module } from "@nestjs/common";
import { ThrottlerStorageService } from "@nestjs/throttler";
import { EnvironmentsService } from "./application/environments.service.js";
import { InstallationService } from "./application/installation.service.js";
import {
  INVALID_SIGNATURE_STORAGE,
  InvalidSignatureLimiter,
} from "./application/invalid-signature-limiter.js";
import { RepositoriesService } from "./application/repositories.service.js";
import { RunsQueryService } from "./application/runs-query.service.js";
import { WebhookService } from "./application/webhook.service.js";
import { EnvironmentsController } from "./http/environments.controller.js";
import { GithubInstallController } from "./http/github-install.controller.js";
import { GithubRepositoriesController } from "./http/github-repositories.controller.js";
import { GithubSetupController } from "./http/github-setup.controller.js";
import { RunsController } from "./http/runs.controller.js";
import { WebhookController } from "./http/webhook.controller.js";
import { EnvironmentsRepository } from "./infra/environments.repository.js";
import { GithubInstallationsRepository } from "./infra/github-installations.repository.js";
import { WebhookDeliveriesRepository } from "./infra/webhook-deliveries.repository.js";
import { PipelineModule } from "./pipeline.module.js";

@Module({
  imports: [PipelineModule],
  controllers: [
    GithubSetupController,
    GithubInstallController,
    GithubRepositoriesController,
    WebhookController,
    EnvironmentsController,
    RunsController,
  ],
  providers: [
    GithubInstallationsRepository,
    InstallationService,
    RepositoriesService,
    RunsQueryService,
    WebhookDeliveriesRepository,
    WebhookService,
    InvalidSignatureLimiter,
    // M1-local storage, so the failure counter never shares buckets with other throttlers.
    { provide: INVALID_SIGNATURE_STORAGE, useClass: ThrottlerStorageService },
    EnvironmentsRepository,
    EnvironmentsService,
  ],
})
export class PipelineHttpModule {}
