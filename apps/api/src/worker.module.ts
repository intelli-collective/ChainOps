import { Module } from "@nestjs/common";
import { PipelineJobsModule } from "./modules/m1-pipeline/pipeline.jobs.module.js";
import { DeploymentJobsModule } from "./modules/m2-deployment/deployment.jobs.module.js";
import { MonitoringJobsModule } from "./modules/m3-monitoring/monitoring.jobs.module.js";
import { GovernanceModule } from "./modules/m4-governance/governance.module.js";
import { PlatformAccessModule } from "./modules/m5-platform/platform-access.module.js";
import { GovernanceJobsModule } from "./modules/m4-governance/governance.jobs.module.js";
import { PlatformAccessJobsModule } from "./modules/m5-platform/platform-access.jobs.module.js";
import { WorkerHealthHttpModule } from "./platform/health/worker-health.http.module.js";
import { PlatformModule } from "./platform/platform.module.js";
import { QueueNudgeHttpModule } from "./platform/queue/http/queue-nudge.http.module.js";

@Module({
  imports: [
    PlatformModule.forRuntime("worker"),
    QueueNudgeHttpModule,
    WorkerHealthHttpModule,
    PipelineJobsModule.withDependencies([GovernanceModule, PlatformAccessModule]),
    DeploymentJobsModule,
    MonitoringJobsModule,
    GovernanceJobsModule,
    PlatformAccessJobsModule,
  ],
})
export class WorkerModule {}
