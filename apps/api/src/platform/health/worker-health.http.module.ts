import { Module } from "@nestjs/common";
import { WorkerHealthController } from "./worker-health.controller.js";

@Module({ controllers: [WorkerHealthController] })
export class WorkerHealthHttpModule {}
