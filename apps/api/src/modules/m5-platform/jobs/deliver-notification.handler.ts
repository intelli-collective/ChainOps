// `m5.deliver-notification` (Jobs-and-Events §2; ADR-028 rule 5.2). Registered only by the worker:
// PlatformAccessJobsModule is imported by WorkerModule alone. The service's `deliver` starts with
// `permissions.forJob(payload, "system.notification.deliver")` (R2, JOB-10).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { m1 } from "@chainops/contracts";
import { NotificationService } from "../application/notification.service.js";

@Injectable()
export class DeliverNotificationHandler implements OnModuleInit {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit(): void {
    this.queue.register("m5.deliver-notification", async (job) => {
      await this.notifications.deliver(job.data);
    });
  }
}
