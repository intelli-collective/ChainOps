import "reflect-metadata";
import type { EventEmitter } from "node:events";
import { NestFactory } from "@nestjs/core";
import { WorkerModule } from "./worker.module.js";
import { DatabaseService } from "./platform/db/database.service.js";
import { describeError } from "./platform/db/describe-error.js";

export async function startWorker(
  signals: Pick<EventEmitter, "once"> = process,
  connectDatabase = false,
) {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  if (connectDatabase) {
    try {
      await app.get(DatabaseService).connect();
    } catch (error) {
      await app.close();
      throw error;
    }
  }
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
  try {
    const { stopped } = await startWorker(process, true);
    await stopped;
  } catch (error) {
    console.error(`Worker failed: ${describeError(error)}`);
    process.exitCode = 1;
  }
}
