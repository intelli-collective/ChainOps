import { Module, type DynamicModule, type ModuleMetadata } from "@nestjs/common";
import { MonitoringModule } from "./monitoring.module.js";
import { WatchersController } from "./http/watchers.controller.js";
import { WatchersRepository } from "./infra/watchers.repository.js";
import { WatchersQueryService } from "./application/watchers-query.service.js";
import { WatcherControlService } from "./application/watcher-control.service.js";
import { EventsController } from "./http/events.controller.js";
import { EventsQueryService } from "./application/events-query.service.js";
import { EventsRepository } from "./infra/events.repository.js";
import { AlertsController } from "./http/alerts.controller.js";
import { AlertsQueryService } from "./application/alerts-query.service.js";
import { AlertsRepository } from "./infra/alerts.repository.js";
import { AlertRulesController } from "./http/alert-rules.controller.js";
import { AlertRulesService } from "./application/alert-rules.service.js";
import { AlertRulesRepository } from "./infra/alert-rules.repository.js";

@Module({
  imports: [MonitoringModule],
  controllers: [WatchersController, AlertRulesController, EventsController, AlertsController],
  providers: [
    WatchersRepository,
    WatchersQueryService,
    WatcherControlService,
    AlertRulesService,
    AlertRulesRepository,
    EventsRepository,
    EventsQueryService,
    AlertsRepository,
    AlertsQueryService,
  ],
})
export class MonitoringHttpModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return { module: MonitoringHttpModule, imports };
  }
}
