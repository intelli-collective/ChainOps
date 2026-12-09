// `m5.cleanup-idempotency-keys` (Jobs-and-Events §2.4, ADR-008 rule 7): hourly. Registered only by
// the worker. The service starts with `permissions.forJob(payload, "system.maintenance.cleanup")`
// (R2, JOB-10).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { m1 } from "@chainops/contracts";
import { CleanupService } from "../application/cleanup.service.js";

export const CLEANUP_IDEMPOTENCY_KEYS_INTERVAL_SECONDS = 3_600;

@Injectable()
export class CleanupIdempotencyKeysHandler implements OnModuleInit {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    private readonly cleanup: CleanupService,
  ) {}

  onModuleInit(): void {
    this.queue.providePeriodicPayloads("m5.cleanup-idempotency-keys", (at) =>
      this.cleanup.payloadsFor(at),
    );
    this.queue.every(
      "m5.cleanup-idempotency-keys",
      CLEANUP_IDEMPOTENCY_KEYS_INTERVAL_SECONDS,
      async (job) => {
        await this.cleanup.cleanupIdempotencyKeys(job.data);
      },
    );
  }
}
