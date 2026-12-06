import { Module } from "@nestjs/common";
import { GithubSetupService } from "./application/github-setup.service.js";
import { PipelineConfigService } from "./application/pipeline-config.service.js";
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
  ],
  exports: [GithubSetupService, DataEncryptionService],
})
export class PipelineModule {}
