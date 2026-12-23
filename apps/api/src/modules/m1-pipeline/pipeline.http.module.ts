import { Module } from "@nestjs/common";
import { ThrottlerStorageService } from "@nestjs/throttler";
import { ArtifactsQueryService } from "./application/artifacts-query.service.js";
import { EnvironmentBalanceService } from "./application/environment-balance.service.js";
import { EnvironmentConnectionService } from "./application/environment-connection.service.js";
import { EnvironmentsService } from "./application/environments.service.js";
import { InstallationStatusService } from "./application/installation-status.service.js";
import { InstallationService } from "./application/installation.service.js";
import {
  INVALID_SIGNATURE_STORAGE,
  InvalidSignatureLimiter,
} from "./application/invalid-signature-limiter.js";
import { CancelRunService } from "./application/cancel-run.service.js";
import { RunsQueryService } from "./application/runs-query.service.js";
import { TriggerRunService } from "./application/trigger-run.service.js";
import { WebhookService } from "./application/webhook.service.js";
import { ArtifactsController } from "./http/artifacts.controller.js";
import { EnvironmentsController } from "./http/environments.controller.js";
import { GithubInstallController } from "./http/github-install.controller.js";
import { GithubInstallationController } from "./http/github-installation.controller.js";
import { GithubRepositoriesController } from "./http/github-repositories.controller.js";
import { GithubSetupController } from "./http/github-setup.controller.js";
import { ProjectArtifactsController } from "./http/project-artifacts.controller.js";
import { RunsController } from "./http/runs.controller.js";
import { WebhookController } from "./http/webhook.controller.js";
import { ArtifactsRepository } from "./infra/artifacts.repository.js";
import { FilesystemArtifactStore } from "./infra/artifact-store.fs.js";
import { GithubInstallationsRepository } from "./infra/github-installations.repository.js";
import { WebhookDeliveriesRepository } from "./infra/webhook-deliveries.repository.js";
import { RunLogStore } from "./infra/logs/run-log-store.fs.js";
import { ARTIFACT_STORE } from "./public/artifact-store.js";
import { PipelineModule } from "./pipeline.module.js";

@Module({
  imports: [PipelineModule],
  controllers: [
    GithubSetupController,
    GithubInstallController,
    GithubInstallationController,
    GithubRepositoriesController,
    WebhookController,
    EnvironmentsController,
    RunsController,
    ArtifactsController,
    ProjectArtifactsController,
  ],
  providers: [
    GithubInstallationsRepository,
    InstallationService,
    InstallationStatusService,
    RunsQueryService,
    CancelRunService,
    RunLogStore,
    ArtifactsQueryService,
    // Stateless; the store and repository stay private to M1, so PipelineModule does not export them.
    ArtifactsRepository,
    { provide: ARTIFACT_STORE, useClass: FilesystemArtifactStore },
    WebhookDeliveriesRepository,
    WebhookService,
    TriggerRunService,
    InvalidSignatureLimiter,
    // M1-local storage, so the failure counter never shares buckets with other throttlers.
    { provide: INVALID_SIGNATURE_STORAGE, useClass: ThrottlerStorageService },
    EnvironmentsService,
    EnvironmentConnectionService,
    EnvironmentBalanceService,
  ],
})
export class PipelineHttpModule {}
