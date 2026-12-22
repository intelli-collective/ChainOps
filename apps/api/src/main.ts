import "reflect-metadata";
import type { IncomingMessage, ServerResponse } from "node:http";
import { NotFoundException, type INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { registerWebhookBodyParser } from "./modules/m1-pipeline/http/webhook-body-parser.js";
import { AppModule } from "./app.module.js";
import { CORRELATION_HEADER, correlationIdFor } from "./platform/context/correlation-id.js";
import { DatabaseService } from "./platform/db/database.service.js";
import { PROBLEM_CONTENT_TYPE, toProblemResponse } from "./platform/errors/problem-details.js";
import { securityHeaders } from "./platform/http/security-headers.js";
import { setupApiDocs } from "./platform/openapi/api-docs.js";
import { loadConfig } from "./platform/config/load-config.js";
import { describeError } from "./platform/db/describe-error.js";
import { QueueService } from "./platform/queue/queue.service.js";

/** Paths outside the API prefix: the same 404 Problem Details as Nest's (API-10). */
function notFound(request: IncomingMessage, response: ServerResponse): void {
  const correlationId = correlationIdFor(request);
  const path = (request.url ?? "/").split("?")[0] ?? "/";
  const { status, body } = toProblemResponse(new NotFoundException(), path, correlationId);
  response.statusCode = status;
  response.setHeader("content-type", PROBLEM_CONTENT_TYPE);
  response.setHeader(CORRELATION_HEADER, correlationId);
  response.end(JSON.stringify(body));
}

export async function createApi(): Promise<INestApplication> {
  // rawBody: the GitHub webhook signature is checked on the raw bytes (ADR-018).
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    rawBody: true,
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix("api/v1");
  app.enableShutdownHooks();
  // First, so parser errors, the docs page and the last-resort 404 carry the headers too.
  app.use(securityHeaders);
  registerWebhookBodyParser(app);
  setupApiDocs(app);
  await app.init();
  // Nest answers JSON 404 only under the prefix. This covers every other path, so it must stay
  // the last handler: register any other middleware before init().
  app.use(notFound);
  return app;
}

async function startApi(): Promise<void> {
  // Validate first, so a bad setting ends the process with one line of names (ADR-009 rule 3).
  const config = loadConfig("api");
  const app = await createApi();
  try {
    await app.get(DatabaseService).connect();
    await app.get(QueueService).start();
    await app.listen(config.CHAINOPS_API_PORT);
  } catch (error) {
    await app.close();
    throw error;
  }
}

if (import.meta.main) {
  try {
    await startApi();
  } catch (error) {
    console.error(`API startup failed: ${describeError(error)}`);
    process.exitCode = 1;
  }
}
