import { Module } from "@nestjs/common";
import { DeploymentModule } from "./deployment.module.js";
import { SubmitDeploymentModule } from "./jobs/submit-deployment.handler.js";

@Module({ imports: [DeploymentModule, SubmitDeploymentModule.withDependencies()] })
export class DeploymentJobsModule {}
