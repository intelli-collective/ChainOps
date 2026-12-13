import { Module } from "@nestjs/common";
import { MonitoringModule } from "./monitoring.module.js";
import { WatchersController } from "./http/watchers.controller.js";
import { WatchersRepository } from "./infra/watchers.repository.js";
import { WatchersQueryService } from "./application/watchers-query.service.js";

@Module({
  imports: [MonitoringModule],
  controllers: [WatchersController],
  providers: [WatchersRepository, WatchersQueryService],
})
export class MonitoringHttpModule {}
