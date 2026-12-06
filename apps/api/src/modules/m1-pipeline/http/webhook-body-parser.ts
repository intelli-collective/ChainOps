import type { IncomingMessage } from "node:http";
import type { NestExpressApplication } from "@nestjs/platform-express";

/** Install before app.init() so the webhook receives raw bytes ahead of Nest's JSON parser. */
export function registerWebhookBodyParser(app: NestExpressApplication): void {
  app.useBodyParser("raw", {
    limit: "10mb",
    inflate: false,
    type: (request: IncomingMessage) =>
      request.method === "POST" &&
      request.url?.split("?", 1)[0] === "/api/v1/github/webhook" &&
      request.headers["content-type"]?.split(";", 1)[0]?.trim().toLowerCase() ===
        "application/json",
  });
}
