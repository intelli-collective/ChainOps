import { Writable } from "node:stream";
import { Body, Controller, Get, Module, Post, type INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { CorrelationId } from "@chainops/contracts";
import pino from "pino";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { CallContextFactory } from "../context/call-context.factory.js";
import { Public } from "../http/public.decorator.js";
import { loggerOptions } from "../logging/logger.options.js";
import { PlatformModule } from "../platform.module.js";
import { UnavailableError } from "./platform.error.js";
import { fail, toProblem } from "./result.js";

const input = z.strictObject({ reason: z.string().min(1) });

/** Test-only routes; never part of AppModule. */
@Controller("t-p-011")
class ProbeController {
  @Public("test-only route")
  @Post("echo")
  echo(@Body({ schema: input }) body: z.infer<typeof input>) {
    return body;
  }

  @Public("test-only route")
  @Get("refused")
  refused() {
    const result = fail("conflict", "M4_ALREADY_DECIDED", "This run already has a decision.");
    if (!result.ok) throw toProblem(result.error);
  }

  @Public("test-only route")
  @Get("down")
  down() {
    throw new UnavailableError("database");
  }

  @Public("test-only route")
  @Get("bug")
  bug() {
    throw new Error("internal detail");
  }
}

@Module({ imports: [PlatformModule.forRuntime("api")], controllers: [ProbeController] })
class ProbeModule {}

const CID = "0193a2b4-0000-7000-8000-0000000000aa";

describe("request pipeline: context, validation, problem details", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    app = await NestFactory.create(ProbeModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/api/v1/t-p-011`;
  });

  afterAll(async () => {
    await app.close();
  });

  it("[AC-T-P-011-01] answers a refused Result with problem+json and the catalogue code", async () => {
    const response = await fetch(`${url}/refused?token=x`, { headers: { "x-request-id": CID } });

    expect(response.status).toBe(409);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(await response.json()).toEqual({
      type: "urn:chainops:problem:m4-already-decided",
      title: "Already decided",
      status: 409,
      detail: "This run already has a decision.",
      instance: "/api/v1/t-p-011/refused",
      code: "M4_ALREADY_DECIDED",
      correlationId: CID,
    });
  });

  it("[AC-T-P-011-02] answers an invalid body with 400 and field errors", async () => {
    const response = await fetch(`${url}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: "", extra: true }),
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as { code: string; errors: { path: string }[] };
    expect(body.code).toBe("PLATFORM_VALIDATION_FAILED");
    expect(body.errors.map((e) => e.path).sort()).toEqual(["", "reason"]);
  });

  it("[AC-T-P-011-02] answers unreadable JSON with 400 PLATFORM_VALIDATION_FAILED", async () => {
    const response = await fetch(`${url}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "PLATFORM_VALIDATION_FAILED" });
  });

  it("passes a valid body through", async () => {
    const response = await fetch(`${url}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: "ok" }),
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ reason: "ok" });
  });

  it("answers an unavailable dependency with 503 and Retry-After", async () => {
    const response = await fetch(`${url}/down`);
    expect(response.status).toBe(503);
    expect(response.headers.get("retry-after")).toBe("10");
    expect(await response.json()).toMatchObject({ code: "PLATFORM_UNAVAILABLE" });
  });

  it("answers a bug with 500 and no internal detail", async () => {
    const response = await fetch(`${url}/bug`);
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toContain("PLATFORM_INTERNAL_ERROR");
    expect(text).not.toContain("internal detail");
  });

  it("answers an unknown route under the prefix with 404 PLATFORM_NOT_FOUND", async () => {
    const response = await fetch(`${url}/nope`);
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });
  });

  it("[AC-T-P-011-03] returns the correlation ID in X-Request-Id, on success and on errors", async () => {
    const given = await fetch(`${url}/echo`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-request-id": CID },
      body: JSON.stringify({ reason: "ok" }),
    });
    expect(given.headers.get("x-request-id")).toBe(CID);

    const created = await fetch(`${url}/refused`);
    const header = created.headers.get("x-request-id");
    expect(header).toMatch(/^[0-9a-f-]{36}$/);
    expect(((await created.json()) as { correlationId: string }).correlationId).toBe(header);
  });

  it("[AC-T-P-011-03] writes the current correlation ID into log lines", () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const logger = pino(loggerOptions("api", { LOG_LEVEL: "info" }, []), sink);

    app
      .get(CallContextFactory)
      .runWithCorrelationId(CID as CorrelationId, () => logger.info("inside"));
    logger.info("outside");

    expect(JSON.parse(lines[0] ?? "{}")).toMatchObject({ msg: "inside", correlationId: CID });
    expect(JSON.parse(lines[1] ?? "{}")).not.toHaveProperty("correlationId");
  });

  it("builds a CallContext with the current correlation ID only inside a context", () => {
    const factory = app.get(CallContextFactory);
    const parts = {
      actor: { kind: "system", component: "platform.maintenance" },
      organizationId: CID,
    } as never;
    expect(() => factory.create(parts)).toThrow();
    const ctx = factory.runWithCorrelationId(CID as CorrelationId, () => factory.create(parts));
    expect(ctx.correlationId).toBe(CID);
  });
});
