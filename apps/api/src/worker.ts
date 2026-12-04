import "reflect-metadata";
import type { EventEmitter } from "node:events";
import { NestFactory } from "@nestjs/core";
import { WorkerModule } from "./worker.module.js";

export async function startWorker(signals: Pick<EventEmitter, "once"> = process) {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  // Nothing else holds the process open until the queue arrives (T-P-010).
  const keepAlive = setInterval(() => {}, 60_000);
  const stopped = new Promise<void>((resolve, reject) => {
    signals.once("SIGTERM", () => {
      clearInterval(keepAlive);
      app.close().then(resolve, reject);
    });
  });
  return { app, stopped };
}

if (import.meta.main) {
  const { stopped } = await startWorker();
  await stopped;
}
