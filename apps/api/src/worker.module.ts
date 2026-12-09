import { Module } from "@nestjs/common";
import { PipelineJobsModule } from "./modules/m1-pipeline/pipeline.jobs.module.js";
import { DeploymentJobsModule } from "./modules/m2-deployment/deployment.jobs.module.js";
import { MonitoringJobsModule } from "./modules/m3-monitoring/monitoring.jobs.module.js";
import { PipelineModule } from "./modules/m1-pipeline/pipeline.module.js";
import { PlatformAccessModule } from "./modules/m5-platform/platform-access.module.js";
import { GovernanceJobsModule } from "./modules/m4-governance/governance.jobs.module.js";
import { PlatformAccessJobsModule } from "./modules/m5-platform/platform-access.jobs.module.js";
import { WorkerHealthHttpModule } from "./platform/health/worker-health.http.module.js";
import { PlatformModule } from "./platform/platform.module.js";
import { QueueNudgeHttpModule } from "./platform/queue/http/queue-nudge.http.module.js";
import { WorkerCrossModuleWiringModule } from "./worker-cross-module-wiring.module.js";
import { GovernanceModule } from "./modules/m4-governance/governance.module.js";

@Module({
  imports: [
    PlatformModule.forRuntime("worker"),
    QueueNudgeHttpModule,
    WorkerHealthHttpModule,
    WorkerCrossModuleWiringModule,
    PipelineJobsModule.withDependencies([
      GovernanceJobsModule.withDependencies([PipelineModule]),
      GovernanceModule,
      PlatformAccessModule,
    ]),
    DeploymentJobsModule,
    MonitoringJobsModule,
    PlatformAccessJobsModule,
  ],
})
export class WorkerModule {}
