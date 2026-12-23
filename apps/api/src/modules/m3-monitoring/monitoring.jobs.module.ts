import { Module } from "@nestjs/common";
import { MonitoringModule } from "./monitoring.module.js";
import { InitWatcherService } from "./application/init-watcher.service.js";
import { WatcherRuntimeService } from "./application/watcher-runtime.service.js";
import { WatchersHandler } from "./jobs/watchers.handler.js";
import { BackfillSubscriptionHandler } from "./jobs/backfill-subscription.handler.js";
import { WatchersRepository } from "./infra/watchers.repository.js";
import { WatcherFailuresRepository } from "./infra/watcher-failures.repository.js";
import { EventsRepository } from "./infra/events.repository.js";
import { EventIndexerService } from "./application/event-indexer.service.js";
import { AlertsRepository } from "./infra/alerts.repository.js";
import { AlertRulesRepository } from "./infra/alert-rules.repository.js";
import { AlertRuleSourceAdapter } from "./infra/alert-rule-source.adapter.js";
import { AlertEvaluationService } from "./application/alert-evaluation.service.js";
import { ALERT_RULE_SOURCE } from "./application/alert-rule-source.js";
import { TransactionsRepository } from "./infra/transactions.repository.js";

@Module({
  imports: [MonitoringModule],
  providers: [
    WatchersRepository,
    WatcherFailuresRepository,
    EventsRepository,
    AlertsRepository,
    AlertRulesRepository,
    TransactionsRepository,
    { provide: ALERT_RULE_SOURCE, useClass: AlertRuleSourceAdapter },
    AlertEvaluationService,
    EventIndexerService,
    InitWatcherService,
    WatcherRuntimeService,
    WatchersHandler,
    BackfillSubscriptionHandler,
  ],
})
export class MonitoringJobsModule {}
