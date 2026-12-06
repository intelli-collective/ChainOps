import { Module } from "@nestjs/common";
import { m2 } from "@chainops/contracts";
import { tempStandInProviders } from "./application/temp-stand-in.providers.js";

// TEMP-STAND-IN (#111): every real-service ticket replaces its token's binding here.
@Module({
  providers: [...tempStandInProviders],
  exports: [m2.DEPLOYMENT_ATTEMPT_PORT, m2.DEPLOYMENT_LIFECYCLE_HOOKS, m2.REGISTRY_READ_SERVICE],
})
export class DeploymentModule {}
