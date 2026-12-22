import { Module, type DynamicModule, type ModuleMetadata } from "@nestjs/common";
import { MonitoringModule } from "./monitoring.module.js";
import { WatchersController } from "./http/watchers.controller.js";
import { WatchersRepository } from "./infra/watchers.repository.js";
import { WatchersQueryService } from "./application/watchers-query.service.js";
import { WatcherSettingsService } from "./application/watcher-settings.service.js";
import { WatcherControlService } from "./application/watcher-control.service.js";
import { WatcherRegistrationService } from "./application/watcher-registration.service.js";
import { EventsController } from "./http/events.controller.js";
import { EventsQueryService } from "./application/events-query.service.js";
import { EventsRepository } from "./infra/events.repository.js";
import { AlertsController } from "./http/alerts.controller.js";
import { AlertsQueryService } from "./application/alerts-query.service.js";
import { AlertsRepository } from "./infra/alerts.repository.js";
import { AlertRulesController } from "./http/alert-rules.controller.js";
import { AlertRulesService } from "./application/alert-rules.service.js";
import { AlertRulesRepository } from "./infra/alert-rules.repository.js";
import { AlertHandlingService } from "./application/alert-handling.service.js";
import { ALERT_RULE_SOURCE } from "./application/alert-rule-source.js";
import { AlertRuleSourceAdapter } from "./infra/alert-rule-source.adapter.js";
import { FailuresController } from "./http/failures.controller.js";
import { WatcherFailuresQueryService } from "./application/watcher-failures-query.service.js";
import { WatcherFailuresRepository } from "./infra/watcher-failures.repository.js";
import { OverviewController } from "./http/overview.controller.js";
import { OverviewQueryService } from "./application/overview-query.service.js";
import { OverviewRepository } from "./infra/overview.repository.js";

@Module({
  imports: [MonitoringModule],
  controllers: [
    WatchersController,
    AlertRulesController,
    EventsController,
    AlertsController,
    FailuresController,
    OverviewController,
  ],
  providers: [
    WatchersRepository,
    WatchersQueryService,
    WatcherSettingsService,
    WatcherControlService,
    WatcherRegistrationService,
    AlertRulesService,
    AlertRulesRepository,
    EventsRepository,
    EventsQueryService,
    AlertsRepository,
    AlertsQueryService,
    AlertHandlingService,
    { provide: ALERT_RULE_SOURCE, useClass: AlertRuleSourceAdapter },
    WatcherFailuresRepository,
    WatcherFailuresQueryService,
    OverviewRepository,
    OverviewQueryService,
  ],
})
export class MonitoringHttpModule {
  static withDependencies(imports: NonNullable<ModuleMetadata["imports"]>): DynamicModule {
    return { module: MonitoringHttpModule, imports };
  }
}
