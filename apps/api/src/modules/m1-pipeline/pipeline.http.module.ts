import { Module } from "@nestjs/common";
import { EnvironmentsService } from "./application/environments.service.js";
import { InstallationService } from "./application/installation.service.js";
import { RepositoriesService } from "./application/repositories.service.js";
import { EnvironmentsController } from "./http/environments.controller.js";
import { GithubInstallController } from "./http/github-install.controller.js";
import { GithubRepositoriesController } from "./http/github-repositories.controller.js";
import { GithubSetupController } from "./http/github-setup.controller.js";
import { EnvironmentsRepository } from "./infra/environments.repository.js";
import { GithubInstallationsRepository } from "./infra/github-installations.repository.js";
import { PipelineModule } from "./pipeline.module.js";

@Module({
  imports: [PipelineModule],
  controllers: [
    GithubSetupController,
    GithubInstallController,
    GithubRepositoriesController,
    EnvironmentsController,
  ],
  providers: [
    GithubInstallationsRepository,
    InstallationService,
    RepositoriesService,
    EnvironmentsRepository,
    EnvironmentsService,
  ],
})
export class PipelineHttpModule {}
