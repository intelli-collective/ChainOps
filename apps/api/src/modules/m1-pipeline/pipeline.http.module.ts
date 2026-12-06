import { Module } from "@nestjs/common";
import { InstallationService } from "./application/installation.service.js";
import { GithubInstallController } from "./http/github-install.controller.js";
import { GithubSetupController } from "./http/github-setup.controller.js";
import { GithubInstallationsRepository } from "./infra/github-installations.repository.js";
import { PipelineModule } from "./pipeline.module.js";

@Module({
  imports: [PipelineModule],
  controllers: [GithubSetupController, GithubInstallController],
  providers: [GithubInstallationsRepository, InstallationService],
})
export class PipelineHttpModule {}
