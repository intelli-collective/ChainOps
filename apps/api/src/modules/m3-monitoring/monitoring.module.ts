import { Module } from "@nestjs/common";
import { m3 } from "@chainops/contracts";
import { WatchersRepository } from "./infra/watchers.repository.js";
import { WatchersQueryService } from "./application/watchers-query.service.js";

@Module({
  providers: [
    WatchersRepository,
    WatchersQueryService,
    { provide: m3.WATCHER_READ_SERVICE, useExisting: WatchersQueryService },
  ],
  exports: [m3.WATCHER_READ_SERVICE],
})
export class MonitoringModule {}
