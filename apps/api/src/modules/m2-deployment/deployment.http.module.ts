import { Module } from "@nestjs/common";
import { DeploymentsQueryService } from "./application/deployments-query.service.js";
import { RequestDeploymentService } from "./application/request-deployment.service.js";
import { WizardQueryService } from "./application/wizard-query.service.js";
import { DeploymentModule } from "./deployment.module.js";
import { DeploymentsController } from "./http/deployments.controller.js";

@Module({
  imports: [DeploymentModule],
  controllers: [DeploymentsController],
  providers: [DeploymentsQueryService, RequestDeploymentService, WizardQueryService],
})
export class DeploymentHttpModule {}
