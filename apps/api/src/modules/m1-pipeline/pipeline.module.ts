import { Module } from "@nestjs/common";
import { m1 } from "@chainops/contracts";
import { GithubSetupService } from "./application/github-setup.service.js";
import { InstallationTokenService } from "./application/installation-token.service.js";
import { PipelineConfigService } from "./application/pipeline-config.service.js";
import { RunReadServiceImpl } from "./application/run-read.service.js";
import { tempStandInProviders, tempStandInTokens } from "./application/temp-stand-in.providers.js";
import { DataEncryptionService } from "./infra/crypto/envelope-encryption.js";
import { GithubAppCredentialsRepository } from "./infra/github-app-credentials.repository.js";
import { GithubRepositoriesRepository } from "./infra/github-repositories.repository.js";
import { PipelineConfigRepository } from "./infra/pipeline-config.repository.js";
import { RunsRepository } from "./infra/runs.repository.js";
import { GitHubStatusFacade } from "./public/github-status.facade.js";

@Module({
  providers: [
    PipelineConfigRepository,
    PipelineConfigService,
    DataEncryptionService,
    GithubAppCredentialsRepository,
    GithubSetupService,
    InstallationTokenService,
    GithubRepositoriesRepository,
    GitHubStatusFacade,
    { provide: m1.GITHUB_STATUS_SERVICE, useExisting: GitHubStatusFacade },
    RunsRepository,
    RunReadServiceImpl,
    { provide: m1.RUN_READ_SERVICE, useExisting: RunReadServiceImpl },
    ...tempStandInProviders,
  ],
  exports: [
    GithubSetupService,
    DataEncryptionService,
    InstallationTokenService,
    GithubRepositoriesRepository,
    m1.GITHUB_STATUS_SERVICE,
    RunReadServiceImpl,
    m1.RUN_READ_SERVICE,
    ...tempStandInTokens,
  ],
})
export class PipelineModule {}
