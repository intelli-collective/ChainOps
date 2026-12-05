import "reflect-metadata";
import type { EventEmitter } from "node:events";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { WorkerModule } from "./worker.module.js";
import { DatabaseService } from "./platform/db/database.service.js";
import { ConfigService } from "@nestjs/config";
import { loadConfig } from "./platform/config/load-config.js";
import { describeError } from "./platform/db/describe-error.js";
import { QueueService } from "./platform/queue/queue.service.js";

export async function startWorker(
  signals: Pick<EventEmitter, "once"> = process,
  connectDatabase = false,
) {
  const httpApp = connectDatabase
    ? await NestFactory.create(WorkerModule, { bufferLogs: true })
    : undefined;
  const app =
    httpApp ?? (await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true }));
  app.useLogger(app.get(Logger));
  if (httpApp) {
    try {
      const port = app.get(ConfigService).getOrThrow<number>("CHAINOPS_WORKER_PORT");
      await httpApp.init();
      await app.get(DatabaseService).connect();
      await app.get(QueueService).start();
      await httpApp.listen(port, "0.0.0.0");
    } catch (error) {
      await app.close();
      throw error;
    }
  }
  const stopped = new Promise<void>((resolve, reject) => {
    signals.once("SIGTERM", () => {
      app.close().then(resolve, reject);
    });
  });
  return { app, stopped };
}

if (import.meta.main) {
  try {
    // Validate first, so a bad setting ends the process with one line of names (ADR-009 rule 3).
    loadConfig("worker");
    const { stopped } = await startWorker(process, true);
    await stopped;
  } catch (error) {
    console.error(`Worker failed: ${describeError(error)}`);
    process.exitCode = 1;
  }
}
