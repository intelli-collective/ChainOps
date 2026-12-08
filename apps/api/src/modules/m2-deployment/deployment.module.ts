import { Module } from "@nestjs/common";
import { m2 } from "@chainops/contracts";
import { tempStandInProviders } from "./application/temp-stand-in.providers.js";
import { DeploymentsRepository } from "./infra/deployments.repository.js";
import { AttemptPortFacade } from "./public/attempt-port.facade.js";

// TEMP-STAND-IN (#111): DEPLOYMENT_ATTEMPT_PORT is real since #181.
@Module({
  providers: [
    DeploymentsRepository,
    AttemptPortFacade,
    { provide: m2.DEPLOYMENT_ATTEMPT_PORT, useExisting: AttemptPortFacade },
    ...tempStandInProviders,
  ],
  exports: [
    DeploymentsRepository,
    m2.DEPLOYMENT_ATTEMPT_PORT,
    m2.DEPLOYMENT_LIFECYCLE_HOOKS,
    m2.REGISTRY_READ_SERVICE,
  ],
})
export class DeploymentModule {}
