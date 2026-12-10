// `m5.cleanup-sessions` (Jobs-and-Events §2.4): daily. Registered only by the worker
// (PlatformAccessJobsModule is imported by WorkerModule alone). The service starts with
// `permissions.forJob(payload, "system.maintenance.cleanup")` (R2, JOB-10).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { m1 } from "@chainops/contracts";
import { CleanupService } from "../application/cleanup.service.js";

export const CLEANUP_SESSIONS_INTERVAL_SECONDS = 86_400;

@Injectable()
export class CleanupSessionsHandler implements OnModuleInit {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    private readonly cleanup: CleanupService,
  ) {}

  onModuleInit(): void {
    // The payload provider must be set before `every` (C-006).
    this.queue.providePeriodicPayloads("m5.cleanup-sessions", (at) => this.cleanup.payloadsFor(at));
    this.queue.every("m5.cleanup-sessions", CLEANUP_SESSIONS_INTERVAL_SECONDS, async (job) => {
      await this.cleanup.cleanupSessions(job.data);
    });
  }
}
