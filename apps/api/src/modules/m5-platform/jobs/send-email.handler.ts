// `m5.send-email` (Jobs-and-Events §2, ADR-019 rule 7.2). Registered only by the worker:
// PlatformAccessJobsModule is imported by WorkerModule alone. The service's `send` starts with
// `permissions.forJob(payload, "system.email.send")` (R2, JOB-10).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { m1 } from "@chainops/contracts";
import { SendEmailService } from "../application/send-email.service.js";

@Injectable()
export class SendEmailHandler implements OnModuleInit {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    private readonly emails: SendEmailService,
  ) {}

  onModuleInit(): void {
    this.queue.register("m5.send-email", async (job) => {
      await this.emails.send(job.data);
    });
  }
}
