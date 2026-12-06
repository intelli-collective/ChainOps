import { Module } from "@nestjs/common";
import { tempStandInProviders, tempStandInTokens } from "./application/temp-stand-in.providers.js";

// TEMP-STAND-IN (#113): every real-service ticket replaces its token's binding here.
@Module({
  providers: [...tempStandInProviders],
  exports: [...tempStandInTokens],
})
export class GovernanceModule {}
