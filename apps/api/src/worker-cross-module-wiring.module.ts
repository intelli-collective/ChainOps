// Worker composition root: gives worker job modules the M5 facades (m5.PERMISSION_SERVICE,
// m5.AUDIT_SERVICE, ...) the same way CrossModuleWiringModule does for the API app, so every
// job handler can call permissions.forJob (R2, JOB-10).
// ASSUMPTION: same temporary wiring as CrossModuleWiringModule; if the lead prefers @Global() on
// PlatformAccessModule, this file is deleted and worker.module.ts imports it directly.
import { Global, Module } from "@nestjs/common";
import { GovernanceModule } from "./modules/m4-governance/governance.module.js";
import { PipelineModule } from "./modules/m1-pipeline/pipeline.module.js";
import { DeploymentModule } from "./modules/m2-deployment/deployment.module.js";
import { PlatformAccessModule } from "./modules/m5-platform/platform-access.module.js";

@Global()
@Module({
  imports: [PlatformAccessModule, PipelineModule, GovernanceModule, DeploymentModule],
  exports: [PlatformAccessModule, PipelineModule, GovernanceModule, DeploymentModule],
})
export class WorkerCrossModuleWiringModule {}
