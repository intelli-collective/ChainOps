import { Module, type DynamicModule } from "@nestjs/common";
import { m1 } from "@chainops/contracts";
import { PlatformConfigModule } from "./config/platform-config.module.js";
import { PlatformContextModule } from "./context/platform-context.module.js";
import { DatabaseService } from "./db/database.service.js";
import { platformLoggingModule } from "./logging/platform-logging.module.js";
import { QueueService } from "./queue/queue.service.js";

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
      ],
      exports: [DatabaseService, QueueService, m1.QUEUE_SERVICE, PlatformContextModule],
    };
  }
}
