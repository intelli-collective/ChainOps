import { Module } from "@nestjs/common";
import { GithubSetupService } from "./application/github-setup.service.js";
import { InstallationTokenService } from "./application/installation-token.service.js";
import { PipelineConfigService } from "./application/pipeline-config.service.js";
import { tempStandInProviders, tempStandInTokens } from "./application/temp-stand-in.providers.js";
import { DataEncryptionService } from "./infra/crypto/envelope-encryption.js";
import { GithubAppCredentialsRepository } from "./infra/github-app-credentials.repository.js";
import { PipelineConfigRepository } from "./infra/pipeline-config.repository.js";

@Module({
  providers: [
    PipelineConfigRepository,
    PipelineConfigService,
    DataEncryptionService,
    GithubAppCredentialsRepository,
    GithubSetupService,
    InstallationTokenService,
    ...tempStandInProviders,
  ],
  exports: [
    GithubSetupService,
    DataEncryptionService,
    InstallationTokenService,
    ...tempStandInTokens,
  ],
})
export class PipelineModule {}
