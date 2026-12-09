import { Module, type DynamicModule, type ModuleMetadata } from "@nestjs/common";
import { PipelineModule } from "./pipeline.module.js";

import { StageRunnerService } from "./application/stage-runner.service.js";
import { WalletKeyEncryptionService } from "./infra/wallet-key-encryption.service.js";
import { RunExecutionRepository } from "./infra/run-execution.repository.js";
import { ExecuteRunHandler } from "./jobs/execute-run.handler.js";
import { GenerateWalletHandler } from "./jobs/generate-wallet.handler.js";
import { FinalizeRunService } from "./application/finalize-run.service.js";

@Module({})
export class PipelineJobsModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return {
      module: PipelineJobsModule,
      imports: [PipelineModule, ...imports],
      providers: [
        RunExecutionRepository,
        StageRunnerService,
        FinalizeRunService,
        ExecuteRunHandler,
        GenerateWalletHandler,
        WalletKeyEncryptionService,
      ],
    };
  }
}
