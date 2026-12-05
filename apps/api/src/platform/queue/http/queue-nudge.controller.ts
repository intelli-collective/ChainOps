import { QUEUE_NAME_VALUES, type QueueName } from "@chainops/contracts";
import { BadRequestException, Body, Controller, HttpCode, Post } from "@nestjs/common";
import { Public } from "../../http/public.decorator.js";
import { QueueService } from "../queue.service.js";

@Controller("internal/queue")
export class QueueNudgeController {
  constructor(private readonly queueService: QueueService) {}

  @Public("ADR-008 rule 9: reachable only on the worker's internal port")
  @HttpCode(204)
  @Post("nudge")
  nudge(@Body() body: unknown): void {
    if (
      !body ||
      typeof body !== "object" ||
      !("queue" in body) ||
      Object.keys(body).length !== 1 ||
      typeof body.queue !== "string" ||
      !QUEUE_NAME_VALUES.some((queue) => queue === body.queue)
    ) {
      throw new BadRequestException("Expected a registered queue");
    }
    this.queueService.nudge(body.queue as QueueName);
  }
}
