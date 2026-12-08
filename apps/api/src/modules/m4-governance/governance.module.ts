import { Module } from "@nestjs/common";
import { m4 } from "@chainops/contracts";
import { PolicyService } from "./application/policy.service.js";
import { tempStandInProviders, tempStandInTokens } from "./application/temp-stand-in.providers.js";

// TEMP-STAND-IN (#113): every real-service ticket replaces its token's binding here.
@Module({
  providers: [...tempStandInProviders, { provide: m4.POLICY_SERVICE, useClass: PolicyService }],
  exports: [...tempStandInTokens, m4.POLICY_SERVICE],
})
export class GovernanceModule {}
