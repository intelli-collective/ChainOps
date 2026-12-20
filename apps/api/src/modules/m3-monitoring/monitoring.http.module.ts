import { Module, type DynamicModule, type ModuleMetadata } from "@nestjs/common";
import { MonitoringModule } from "./monitoring.module.js";
import { WatchersController } from "./http/watchers.controller.js";
import { WatchersRepository } from "./infra/watchers.repository.js";
import { WatchersQueryService } from "./application/watchers-query.service.js";
import { EventsController } from "./http/events.controller.js";
import { EventsQueryService } from "./application/events-query.service.js";
import { EventsRepository } from "./infra/events.repository.js";
import { AlertRulesController } from "./http/alert-rules.controller.js";
import { AlertRulesService } from "./application/alert-rules.service.js";
import { AlertRulesRepository } from "./infra/alert-rules.repository.js";

@Module({
  imports: [MonitoringModule],
  controllers: [WatchersController, AlertRulesController, EventsController],
  providers: [
    WatchersRepository,
    WatchersQueryService,
    AlertRulesService,
    AlertRulesRepository,
    EventsRepository,
    EventsQueryService,
  ],
})
export class MonitoringHttpModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return { module: MonitoringHttpModule, imports };
  }
}
