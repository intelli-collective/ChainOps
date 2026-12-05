import { Module, type DynamicModule } from "@nestjs/common";
import { m1 } from "@chainops/contracts";
import { DatabaseService } from "./db/database.service.js";
import { QueueService } from "./queue/queue.service.js";

@Module({})
export class PlatformModule {
  static forRuntime(runtime: "api" | "worker"): DynamicModule {
    return {
      module: PlatformModule,
      global: true,
      providers: [
        { provide: DatabaseService, useFactory: () => new DatabaseService(runtime) },
        { provide: QueueService, useFactory: () => new QueueService(runtime) },
        { provide: m1.QUEUE_SERVICE, useExisting: QueueService },
      ],
      exports: [DatabaseService, QueueService, m1.QUEUE_SERVICE],
    };
  }
}
