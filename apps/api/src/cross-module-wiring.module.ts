// ASSUMPTION: temporary composition-root wiring until T-M5-011 (#134) lands CallContextFactory.fromRequest and a public session accessor; then delete INSTALL_SESSION_RESOLVER and this sessionOf import. If the lead prefers @Global() on PlatformAccessModule, only this file changes.
import { Global, Module } from "@nestjs/common";
import type { IncomingMessage } from "node:http";
import { INSTALL_SESSION_RESOLVER } from "./modules/m1-pipeline/http/github-install.controller.js";
import { PipelineModule } from "./modules/m1-pipeline/pipeline.module.js";
import { GovernanceModule } from "./modules/m4-governance/governance.module.js";
import { NotAuthenticatedError, sessionOf } from "./modules/m5-platform/http/session.guard.js";
import { PlatformAccessModule } from "./modules/m5-platform/platform-access.module.js";

@Global()
@Module({
  imports: [PlatformAccessModule, PipelineModule, GovernanceModule],
  providers: [
    {
      provide: INSTALL_SESSION_RESOLVER,
      useValue: (request: IncomingMessage) => {
        const session = sessionOf(request);
        if (!session) throw new NotAuthenticatedError();
        return { userId: session.userId, sessionId: session.sessionId };
      },
    },
  ],
  exports: [PlatformAccessModule, PipelineModule, GovernanceModule, INSTALL_SESSION_RESOLVER],
})
export class CrossModuleWiringModule {}
