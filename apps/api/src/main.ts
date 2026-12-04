import "reflect-metadata";
import type { ServerResponse } from "node:http";
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

function notFound(_request: unknown, response: ServerResponse): void {
  response.statusCode = 404;
  response.setHeader("content-type", "application/json; charset=utf-8");
  response.end(JSON.stringify({ statusCode: 404, message: "Not Found" }));
}

export async function createApi(): Promise<INestApplication> {
  // rawBody: the GitHub webhook signature is checked on the raw bytes (ADR-018).
  const app = await NestFactory.create(AppModule, { rawBody: true });
  app.setGlobalPrefix("api/v1");
  app.enableShutdownHooks();
  await app.init();
  // Nest answers JSON 404 only under the prefix. This covers every other path, so it must stay
  // the last handler: register any other middleware before init().
  app.use(notFound);
  return app;
}

if (import.meta.main) {
  const app = await createApi();
  // Validation of this variable arrives with platform/config (T-P-009).
  await app.listen(Number(process.env.CHAINOPS_API_PORT ?? 3001));
}
