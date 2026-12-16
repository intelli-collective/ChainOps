import { Module } from "@nestjs/common";
import { DeploymentModule } from "./deployment.module.js";
import { ConfirmDeploymentHandler } from "./jobs/confirm-deployment.handler.js";
import { SubmitDeploymentModule } from "./jobs/submit-deployment.handler.js";
import { SyncRegistryHandler } from "./jobs/sync-registry.handler.js";

@Module({
  imports: [DeploymentModule, SubmitDeploymentModule.withDependencies()],
  providers: [ConfirmDeploymentHandler, SyncRegistryHandler],
})
export class DeploymentJobsModule {}
