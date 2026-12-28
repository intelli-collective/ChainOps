import { Module, type DynamicModule, type ModuleMetadata } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PipelineModule } from "./pipeline.module.js";

import { BUILD_ENV, BuildStageService } from "./application/build-stage.service.js";
import { RunSandboxService } from "./application/run-sandbox.service.js";
import { TestStageService } from "./application/test-stage.service.js";
import { RunRecoveryService } from "./application/run-recovery.service.js";
import { CheckoutStageService } from "./application/checkout-stage.service.js";
import { StageCommandService } from "./application/stage-command.service.js";
import { StageRunnerService } from "./application/stage-runner.service.js";
import { WalletKeyEncryptionService } from "./infra/wallet-key-encryption.service.js";
import { RunLogStore } from "./infra/logs/run-log-store.fs.js";
import { ExecuteRunHandler } from "./jobs/execute-run.handler.js";
import { GenerateWalletHandler } from "./jobs/generate-wallet.handler.js";
import { ProcessGitHubEventHandler } from "./jobs/process-github-event.handler.js";
import { CancelRunHandler } from "./jobs/cancel-run.handler.js";
import { SweepOrphanContainersHandler } from "./jobs/sweep-orphan-containers.handler.js";
import { RunDockerClient } from "./infra/docker/run-docker.client.js";
import {
  FetchSourceArchiveClient,
  SOURCE_ARCHIVE_CLIENT,
} from "./infra/github/source-archive.client.js";

@Module({})
export class PipelineJobsModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return {
      module: PipelineJobsModule,
      imports: [PipelineModule, ...imports],
      providers: [
        {
          provide: RunDockerClient,
          inject: [ConfigService],
          useFactory: (config: ConfigService) =>
            new RunDockerClient(
              config.getOrThrow<string>("CHAINOPS_RUN_DOCKER_HOST"),
              {
                installId: config.getOrThrow<string>("CHAINOPS_INSTALL_ID"),
                imageRepository: config.getOrThrow<string>("CHAINOPS_RUNNER_IMAGE"),
                cpus: config.getOrThrow<number>("CHAINOPS_RUN_CPUS"),
                memoryMb: config.getOrThrow<number>("CHAINOPS_RUN_MEMORY_MB"),
                pidsLimit: config.getOrThrow<number>("CHAINOPS_RUN_PIDS_LIMIT"),
              },
              undefined,
              undefined,
              config.getOrThrow<string>("CHAINOPS_RUN_BUILD_NETWORK"),
            ),
        },
        RunLogStore,
        { provide: SOURCE_ARCHIVE_CLIENT, useFactory: () => new FetchSourceArchiveClient() },
        { provide: BUILD_ENV, useValue: {} },
        StageCommandService,
        BuildStageService,
        TestStageService,
        RunSandboxService,
        CheckoutStageService,
        StageRunnerService,
        RunRecoveryService,
        ExecuteRunHandler,
        GenerateWalletHandler,
        CancelRunHandler,
        ProcessGitHubEventHandler,
        SweepOrphanContainersHandler,
        WalletKeyEncryptionService,
      ],
    };
  }
}
