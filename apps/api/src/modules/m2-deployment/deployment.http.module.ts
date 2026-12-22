import { Module, type DynamicModule, type ModuleMetadata } from "@nestjs/common";
import { DeploymentsQueryService } from "./application/deployments-query.service.js";
import { RegistryQueryService } from "./application/registry-query.service.js";
import { RequestDeploymentService } from "./application/request-deployment.service.js";
import { WizardQueryService } from "./application/wizard-query.service.js";
import { DeploymentModule } from "./deployment.module.js";
import { DeploymentsController } from "./http/deployments.controller.js";
import { RegistryController } from "./http/registry.controller.js";

@Module({
  imports: [DeploymentModule],
  controllers: [DeploymentsController, RegistryController],
  providers: [
    DeploymentsQueryService,
    RegistryQueryService,
    RequestDeploymentService,
    WizardQueryService,
  ],
})
export class DeploymentHttpModule {
  /** Other modules' providers (M3 WatcherReadService) come from the composition root. */
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return { module: DeploymentHttpModule, imports };
  }
}
