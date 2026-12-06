import { Controller, HttpCode, Module, Post, Req, type RawBodyRequest } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { IncomingMessage } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Public } from "../../../platform/http/public.decorator.js";
import { registerWebhookBodyParser } from "./webhook-body-parser.js";

@Controller("github")
class ParserProbeController {
  @Public("test-only parser probe")
  @Post("webhook")
  @HttpCode(200)
  webhook(@Req() request: RawBodyRequest<IncomingMessage>) {
    return { size: request.rawBody?.length };
  }

  @Public("test-only parser probe")
  @Post("webhook/other")
  other() {
    return {};
  }
}

@Module({ controllers: [ParserProbeController] })
class ParserProbeModule {}

describe("GitHub webhook raw parser", () => {
  let app: NestExpressApplication;
  let base: string;

  beforeAll(async () => {
    app = await NestFactory.create<NestExpressApplication>(ParserProbeModule, {
      rawBody: true,
      logger: false,
    });
    app.setGlobalPrefix("api/v1");
    registerWebhookBodyParser(app);
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1/github/webhook`;
  });

  afterAll(async () => {
    await app.close();
  });

  function post(url: string, body: string) {
    return fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body });
  }

  it("[AC-M1.3.F02] accepts more than 100 KiB only on the webhook path", async () => {
    const body = JSON.stringify({ payload: " ".repeat(150 * 1024) });
    const webhook = await post(base, body);
    expect(webhook.status).toBe(200);
    expect(await webhook.json()).toEqual({ size: Buffer.byteLength(body) });
    const adjacent = await post(`${base}/other`, body);
    expect(adjacent.status).toBe(413);
    await adjacent.body?.cancel();
  });

  it("[ADR-018 rule 2.2] leaves JSON parsing to the webhook handler", async () => {
    const webhook = await post(base, "{");
    expect(await webhook.json()).toEqual({ size: 1 });
    const adjacent = await post(`${base}/other`, "{");
    expect(adjacent.status).toBe(400);
    await adjacent.body?.cancel();
  });
});
