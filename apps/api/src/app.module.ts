import { Module } from "@nestjs/common";
import { CrossModuleWiringModule } from "./cross-module-wiring.module.js";
import { PipelineHttpModule } from "./modules/m1-pipeline/pipeline.http.module.js";
import { DeploymentHttpModule } from "./modules/m2-deployment/deployment.http.module.js";
import { DeploymentModule } from "./modules/m2-deployment/deployment.module.js";
import { MonitoringModule } from "./modules/m3-monitoring/monitoring.module.js";
import { MonitoringHttpModule } from "./modules/m3-monitoring/monitoring.http.module.js";
import { GovernanceHttpModule } from "./modules/m4-governance/governance.http.module.js";
import { GovernanceModule } from "./modules/m4-governance/governance.module.js";
import { PipelineModule } from "./modules/m1-pipeline/pipeline.module.js";
import { PlatformAccessHttpModule } from "./modules/m5-platform/platform-access.http.module.js";
import { PlatformMembershipHttpModule } from "./modules/m5-platform/platform-membership.http.module.js";
import { MonitoringMemberHooksModule } from "./modules/m3-monitoring/monitoring-member-hooks.module.js";
import { HealthHttpModule } from "./platform/health/health.http.module.js";
import { PlatformModule } from "./platform/platform.module.js";

@Module({
  imports: [
    PlatformModule.forRuntime("api"),
    CrossModuleWiringModule,
    HealthHttpModule,
    PipelineHttpModule,
    DeploymentHttpModule.withDependencies([MonitoringModule]),
    // PipelineModule added for FR-M3-003 Add Contract: needs M1's environment and artifact reads.
    MonitoringHttpModule.withDependencies([DeploymentModule, PipelineModule]),
    GovernanceHttpModule,
    // DeploymentModule added for the project dashboard (#294 / P-50): M2's C-034 deployment section.
    PlatformAccessHttpModule.withDependencies([PipelineModule, GovernanceModule, DeploymentModule]),
    PlatformMembershipHttpModule.withDependencies([MonitoringMemberHooksModule]),
  ],
})
export class AppModule {}
