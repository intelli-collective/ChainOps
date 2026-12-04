import { Module } from "@nestjs/common";
import { DeploymentModule } from "./deployment.module.js";

@Module({ imports: [DeploymentModule] })
export class DeploymentJobsModule {}
