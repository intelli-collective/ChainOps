import { Module } from "@nestjs/common";
import { m2 } from "@chainops/contracts";
import { tempStandInProviders } from "./application/temp-stand-in.providers.js";
import { DeploymentsRepository } from "./infra/deployments.repository.js";
import { RegistryRepository } from "./infra/registry.repository.js";
import { RegistrySyncRepository } from "./infra/registry-sync.repository.js";
import { AttemptPortFacade } from "./public/attempt-port.facade.js";
import { DeploymentDashboardFacade } from "./public/dashboard.facade.js";
import { RegistryReadFacade } from "./public/registry-read.facade.js";

// TEMP-STAND-IN (#111): DEPLOYMENT_ATTEMPT_PORT is real since #181; REGISTRY_READ_SERVICE since #244.
@Module({
  providers: [
    DeploymentsRepository,
    RegistryRepository,
    RegistrySyncRepository,
    AttemptPortFacade,
    RegistryReadFacade,
    DeploymentDashboardFacade,
    { provide: m2.DEPLOYMENT_ATTEMPT_PORT, useExisting: AttemptPortFacade },
    { provide: m2.REGISTRY_READ_SERVICE, useExisting: RegistryReadFacade },
    { provide: m2.DEPLOYMENT_DASHBOARD, useExisting: DeploymentDashboardFacade },
    ...tempStandInProviders,
  ],
  exports: [
    DeploymentsRepository,
    RegistryRepository,
    RegistrySyncRepository,
    m2.DEPLOYMENT_ATTEMPT_PORT,
    m2.DEPLOYMENT_LIFECYCLE_HOOKS,
    m2.REGISTRY_READ_SERVICE,
    m2.DEPLOYMENT_DASHBOARD,
  ],
})
export class DeploymentModule {}
