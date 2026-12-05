import { Module } from "@nestjs/common";
import { QueueNudgeController } from "./queue-nudge.controller.js";

@Module({ controllers: [QueueNudgeController] })
export class QueueNudgeHttpModule {}
