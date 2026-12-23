// m1.cancel-run (Jobs-and-Events row 33). Worker-only: kills the run's container by its
// ownership labels so an in-flight docker call fails and the executor reclassifies it as
// "cancelled" (ADR-026 r1.5). Between stages, the executor's own loop-top check already
// catches the cancellation on its own, so a missing container here is not an error.
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { m1, m5, QUEUE_PAYLOAD_SCHEMAS } from "@chainops/contracts";
import { RunDockerClient } from "../infra/docker/run-docker.client.js";

@Injectable()
export class CancelRunHandler implements OnModuleInit {
  constructor(
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly docker: RunDockerClient,
  ) {}

  onModuleInit(): void {
    this.queue.register("m1.cancel-run", (job) => this.handle(job));
  }

  async handle(job: m1.JobContext<"m1.cancel-run">): Promise<void> {
    const payload = QUEUE_PAYLOAD_SCHEMAS["m1.cancel-run"].parse(job.data);
    // The job's actor is the cancelling user for "user", m5.archive for "project_archived"
    // (Jobs-and-Events row 33): no SystemAction is needed for the user-initiated path.
    await this.permissions.forJob(
      payload,
      payload.reason === "user" ? "run.cancel" : "system.run.cancelForArchive",
    );
    await this.docker.removeByRunId(payload.runId);
  }
}
