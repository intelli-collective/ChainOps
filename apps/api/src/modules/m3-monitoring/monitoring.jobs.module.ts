import { Module } from "@nestjs/common";
import { MonitoringModule } from "./monitoring.module.js";
import { InitWatcherService } from "./application/init-watcher.service.js";
import { WatcherRuntimeService } from "./application/watcher-runtime.service.js";
import { WatchersHandler } from "./jobs/watchers.handler.js";
import { WatchersRepository } from "./infra/watchers.repository.js";

@Module({
  imports: [MonitoringModule],
  providers: [WatchersRepository, InitWatcherService, WatcherRuntimeService, WatchersHandler],
})
export class MonitoringJobsModule {}
