import { Module, type DynamicModule, type ModuleMetadata } from "@nestjs/common";
import { m4 } from "@chainops/contracts";
import { SlitherStageService } from "./application/slither-stage.service.js";
import { GovernanceModule } from "./governance.module.js";

@Module({ imports: [GovernanceModule] })
export class GovernanceJobsModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return {
      module: GovernanceJobsModule,
      imports,
      providers: [{ provide: m4.STAGE_SERVICE, useClass: SlitherStageService }],
      exports: [m4.STAGE_SERVICE, GovernanceModule],
    };
  }
}
