import { describe, expect, it } from "vitest";
import type { QueueService } from "../queue/queue.service.js";
import { WorkerHealthController } from "./worker-health.controller.js";

describe("WorkerHealthController", () => {
  it("[ADR-009 rule 14] stays live and reports a stopped queue as degraded", () => {
    const queue = { isRunning: false };
    const controller = new WorkerHealthController(queue as unknown as QueueService);

    expect(controller.live()).toEqual({ status: "ok", degraded: ["queue"] });
    queue.isRunning = true;
    expect(controller.live()).toEqual({ status: "ok" });
  });
});
