import { Module } from "@nestjs/common";
import { DeploymentsQueryService } from "./application/deployments-query.service.js";
import { DeploymentModule } from "./deployment.module.js";
import { DeploymentsController } from "./http/deployments.controller.js";

@Module({
  imports: [DeploymentModule],
  controllers: [DeploymentsController],
  providers: [DeploymentsQueryService],
})
export class DeploymentHttpModule {}
