import { Module, type DynamicModule, type Provider } from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from "@nestjs/core";
import { m1 } from "@chainops/contracts";
import { PlatformConfigModule } from "./config/platform-config.module.js";
import { PlatformContextModule } from "./context/platform-context.module.js";
import { DatabaseService } from "./db/database.service.js";
import { ProblemDetailsFilter } from "./errors/problem-details.filter.js";
import { EtagInterceptor } from "./http/etag.interceptor.js";
import { platformLoggingModule } from "./logging/platform-logging.module.js";
import { QueueService } from "./queue/queue.service.js";
import { createSchemaValidationPipe } from "./validation/schema-validation.pipe.js";

/**
 * Public API request pipeline: validation, then Problem Details (ADR-002 rule 10.4-10.5), and
 * ETags on @Polled() routes (ADR-007, T-P-025).
 */
const API_PIPELINE: Provider[] = [
  { provide: APP_PIPE, useFactory: createSchemaValidationPipe },
  { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  { provide: APP_INTERCEPTOR, useClass: EtagInterceptor },
];

@Module({})
export class PlatformModule {
  static forRuntime(runtime: "api" | "worker"): DynamicModule {
    return {
      module: PlatformModule,
      global: true,
      // Config is validated when Nest builds the module graph; the logger reads it (ADR-009).
      imports: [
        PlatformConfigModule.forRuntime(runtime),
        PlatformContextModule,
        platformLoggingModule(runtime),
      ],
      providers: [
        { provide: DatabaseService, useFactory: () => new DatabaseService(runtime) },
        { provide: QueueService, useFactory: () => new QueueService(runtime) },
        { provide: m1.QUEUE_SERVICE, useExisting: QueueService },
        // ASSUMPTION: api only; the worker's internal routes keep their own answers (ADR-008).
        ...(runtime === "api" ? API_PIPELINE : []),
      ],
      exports: [DatabaseService, QueueService, m1.QUEUE_SERVICE, PlatformContextModule],
    };
  }
}
