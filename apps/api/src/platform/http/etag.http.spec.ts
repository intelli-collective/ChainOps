// HTTP tests for ETag / If-None-Match on @Polled() routes (T-P-025, ADR-003 rule 9, ADR-007).
import { Controller, Get, type INestApplication, Module, Post } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PlatformModule } from "../platform.module.js";
import { POLLED_CACHE_CONTROL, Polled, weakEtag } from "./etag.interceptor.js";
import { Public } from "./public.decorator.js";

/** The data the polled route serves; a test changes it to simulate a new run state. */
let current: { status: string } = { status: "running" };

/** Test-only routes; never part of AppModule. */
@Controller("t-p-025")
class ProbeController {
  @Public("test-only route")
  @Polled()
  @Get("polled")
  polled() {
    return current;
  }

  @Public("test-only route")
  @Polled()
  @Get("polled-empty")
  polledEmpty() {
    return undefined;
  }

  @Public("test-only route")
  @Get("plain")
  plain() {
    return current;
  }

  @Public("test-only route")
  @Polled()
  @Post("polled")
  post() {
    return current;
  }
}

@Module({ imports: [PlatformModule.forRuntime("api")], controllers: [ProbeController] })
class ProbeModule {}

describe("ETag and 304 on polled endpoints (T-P-025)", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    app = await NestFactory.create(ProbeModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    url = `${await app.getUrl()}/api/v1/t-p-025`;
  });

  beforeEach(() => {
    current = { status: "running" };
  });

  afterAll(async () => {
    await app.close();
  });

  it("[AC-T-P-025-01] same data → 304 without a body; changed data → 200 with a new ETag", async () => {
    const first = await fetch(`${url}/polled`);
    expect(first.status).toBe(200);
    const etag = first.headers.get("etag");
    expect(etag).toBe(weakEtag({ status: "running" }));
    expect(first.headers.get("cache-control")).toBe(POLLED_CACHE_CONTROL);
    expect(await first.json()).toEqual({ status: "running" });

    const unchanged = await fetch(`${url}/polled`, { headers: { "if-none-match": etag ?? "" } });
    expect(unchanged.status).toBe(304);
    expect(unchanged.headers.get("etag")).toBe(etag);
    expect(await unchanged.text()).toBe("");

    current = { status: "finished" };
    const changed = await fetch(`${url}/polled`, { headers: { "if-none-match": etag ?? "" } });
    expect(changed.status).toBe(200);
    const newEtag = changed.headers.get("etag");
    expect(newEtag).toMatch(/^W\/"[A-Za-z0-9_-]+"$/);
    expect(newEtag).not.toBe(etag);
    expect(await changed.json()).toEqual({ status: "finished" });
  });

  it("matches the ETag in a list of tags and ignores a different one", async () => {
    const etag = weakEtag(current);

    const listed = await fetch(`${url}/polled`, {
      headers: { "if-none-match": `W/"other", ${etag}` },
    });
    expect(listed.status).toBe(304);

    const other = await fetch(`${url}/polled`, { headers: { "if-none-match": 'W/"other"' } });
    expect(other.status).toBe(200);
  });

  it("is opt-in: a route without @Polled() sends no ETag and never answers 304", async () => {
    const response = await fetch(`${url}/plain`, {
      headers: { "if-none-match": weakEtag(current) },
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBeNull();
    expect(response.headers.get("cache-control")).toBeNull();
  });

  it("tags only GET: a POST on a @Polled() handler is not tagged", async () => {
    const response = await fetch(`${url}/polled`, {
      method: "POST",
      headers: { "if-none-match": weakEtag(current) },
    });

    expect(response.status).toBe(201);
    expect(response.headers.get("etag")).toBeNull();
  });

  it("sends no ETag for an empty body", async () => {
    const response = await fetch(`${url}/polled-empty`);

    expect(response.status).toBe(200);
    expect(response.headers.get("etag")).toBeNull();
  });
});
