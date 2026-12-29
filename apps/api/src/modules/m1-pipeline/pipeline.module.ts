import { Module } from "@nestjs/common";
import { m1 } from "@chainops/contracts";
import { ArtifactIngestService } from "./application/artifact-ingest.service.js";
import { ArtifactReadServiceImpl } from "./application/artifact-read.service.js";
import { GitHubSyncService } from "./application/github-sync.service.js";
import { GithubSetupService } from "./application/github-setup.service.js";
import { InstallationTokenService } from "./application/installation-token.service.js";
import { PipelineConfigService } from "./application/pipeline-config.service.js";
import { ProjectSetupServiceImpl } from "./application/project-setup.service.js";
import { RepositoriesService } from "./application/repositories.service.js";
import { RunReadServiceImpl } from "./application/run-read.service.js";
import { RunFinalizeService } from "./application/run-finalize.service.js";
import { tempStandInProviders, tempStandInTokens } from "./application/temp-stand-in.providers.js";
import { ArtifactsRepository } from "./infra/artifacts.repository.js";
import { FilesystemArtifactStore } from "./infra/artifact-store.fs.js";
import { DataEncryptionService } from "./infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "./infra/environments.repository.js";
import { GithubAppCredentialsRepository } from "./infra/github-app-credentials.repository.js";
import { GithubRepositoriesRepository } from "./infra/github-repositories.repository.js";
import { PipelineConfigRepository } from "./infra/pipeline-config.repository.js";
import { RunExecutionRepository } from "./infra/run-execution.repository.js";
import { RunsRepository } from "./infra/runs.repository.js";
import { EnvironmentReadFacade } from "./public/environment-read.facade.js";
import { ARTIFACT_STORE } from "./public/artifact-store.js";
import { PipelineDashboardFacade } from "./public/dashboard.facade.js";
import { GitHubStatusFacade } from "./public/github-status.facade.js";
import { RpcClientFactoryImpl } from "./public/rpc-client-factory.js";

@Module({
  providers: [
    PipelineConfigRepository,
    PipelineConfigService,
    DataEncryptionService,
    GithubAppCredentialsRepository,
    GithubSetupService,
    InstallationTokenService,
    GithubRepositoriesRepository,
    GitHubSyncService,
    GitHubStatusFacade,
    { provide: m1.GITHUB_STATUS_SERVICE, useExisting: GitHubStatusFacade },
    ArtifactsRepository,
    FilesystemArtifactStore,
    { provide: ARTIFACT_STORE, useExisting: FilesystemArtifactStore },
    ArtifactIngestService,
    ArtifactReadServiceImpl,
    { provide: m1.ARTIFACT_READ_SERVICE, useExisting: ArtifactReadServiceImpl },
    RunsRepository,
    RunExecutionRepository,
    RunFinalizeService,
    RunReadServiceImpl,
    { provide: m1.RUN_READ_SERVICE, useExisting: RunReadServiceImpl },
    PipelineDashboardFacade,
    { provide: m1.PIPELINE_DASHBOARD, useExisting: PipelineDashboardFacade },
    RepositoriesService,
    ProjectSetupServiceImpl,
    { provide: m1.PROJECT_SETUP_SERVICE, useExisting: ProjectSetupServiceImpl },
    EnvironmentsRepository,
    RpcClientFactoryImpl,
    { provide: m1.RPC_CLIENT_FACTORY, useExisting: RpcClientFactoryImpl },
    EnvironmentReadFacade,
    { provide: m1.ENVIRONMENT_READ_SERVICE, useExisting: EnvironmentReadFacade },
    ...tempStandInProviders,
  ],
  exports: [
    GithubSetupService,
    DataEncryptionService,
    InstallationTokenService,
    GithubRepositoriesRepository,
    GitHubSyncService,
    PipelineConfigRepository,
    m1.GITHUB_STATUS_SERVICE,
    RunsRepository,
    RunExecutionRepository,
    RunFinalizeService,
    ArtifactIngestService,
    m1.ARTIFACT_READ_SERVICE,
    m1.RUN_READ_SERVICE,
    m1.PIPELINE_DASHBOARD,
    RepositoriesService,
    m1.PROJECT_SETUP_SERVICE,
    EnvironmentsRepository,
    m1.RPC_CLIENT_FACTORY,
    m1.ENVIRONMENT_READ_SERVICE,
    ...tempStandInTokens,
  ],
})
export class PipelineModule {}
