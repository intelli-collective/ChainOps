import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { sql } from "drizzle-orm";
import { DatabaseService } from "../db/database.service.js";
import { QueueService } from "../queue/queue.service.js";
import { HealthController } from "./health.controller.js";
import { ReadinessService, type DbProfile } from "./readiness.service.js";

@Module({
  controllers: [HealthController],
  providers: [
    {
      provide: ReadinessService,
      inject: [DatabaseService, QueueService, ConfigService],
      useFactory: (database: DatabaseService, queue: QueueService, config: ConfigService) =>
        new ReadinessService(
          () => database.db.execute(sql`select 1`),
          () => queue.isRunning,
          config.getOrThrow<DbProfile>("DB_PROFILE"),
        ),
    },
  ],
})
export class HealthHttpModule {}
