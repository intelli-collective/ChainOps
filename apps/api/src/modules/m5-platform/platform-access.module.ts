import { Module } from "@nestjs/common";
import { m5 } from "@chainops/contracts";
import { tempStandInProviders } from "./application/temp-stand-in.providers.js";

// TEMP-STAND-IN (#114): every real-service ticket replaces its token's binding here.
@Module({
  providers: [...tempStandInProviders],
  exports: [
    m5.PERMISSION_SERVICE,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.MEMBERS_DIRECTORY,
    m5.CALL_CONTEXT_FACTORY,
    m5.AUDIT_SERVICE,
    m5.NOTIFICATION_SERVICE,
    m5.PROJECT_LIFECYCLE_COMMANDS,
    m5.MEMBERSHIP_COMMANDS,
  ],
})
export class PlatformAccessModule {}
