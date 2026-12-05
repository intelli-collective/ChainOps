import { Controller, Get } from "@nestjs/common";
import { Public } from "../http/public.decorator.js";
import { QueueService } from "../queue/queue.service.js";

/**
 * Worker liveness on the internal port 3002, never published (ADR-009 rule 14, HLT-03).
 * Never touches the database. A stopped pg-boss is reported as degraded without failing
 * liveness; the watcher loop joins this list when M3 adds it.
 */
@Controller("internal/health")
export class WorkerHealthController {
  constructor(private readonly queue: QueueService) {}

  @Public("ADR-009 rule 14: reachable only on the worker's internal port")
  @Get("live")
  live() {
    return this.queue.isRunning ? { status: "ok" } : { status: "ok", degraded: ["queue"] };
  }
}
