import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApi } from "./main.js";

describe("api entry point", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    app = await createApi();
    await app.listen(0, "127.0.0.1");
    url = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(["/api/v1/unknown", "/unknown"])(
    "answers %s with a Problem Details 404",
    async (path) => {
      const response = await fetch(`${url}${path}`);

      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toContain("application/problem+json");
      expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);
      expect(await response.json()).toMatchObject({
        status: 404,
        code: "PLATFORM_NOT_FOUND",
        instance: path,
      });
    },
  );

  it.each(["/api/v1/health/live", "/api/v1/health/ready", "/api/v1/unknown", "/unknown"])(
    "[AC-524-04] sends the security headers on %s",
    async (path) => {
      const response = await fetch(`${url}${path}`);
      await response.body?.cancel();

      expect(response.headers.get("content-security-policy")).toBe(
        "default-src 'none'; frame-ancestors 'none'",
      );
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("x-frame-options")).toBe("DENY");
      expect(response.headers.get("x-powered-by")).toBeNull();
    },
    15_000,
  );

  it("[HLT-01] answers liveness without a database", async () => {
    const response = await fetch(`${url}/api/v1/health/live`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });

  it("[AC-T-P-009-03] fails readiness with Problem Details while the database is unreachable", async () => {
    // The test env points DATABASE_URL at a closed local port and the queue is not started.
    const response = await fetch(`${url}/api/v1/health/ready`, {
      headers: { "x-request-id": "0193a2b4-0000-7000-8000-000000000009" },
    });

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toContain("application/problem+json");
    expect(response.headers.get("retry-after")).toBe("10");
    expect(await response.json()).toEqual({
      type: "urn:chainops:problem:platform-unavailable",
      title: "ChainOps is temporarily unavailable. Try again shortly.",
      status: 503,
      code: "PLATFORM_UNAVAILABLE",
      correlationId: "0193a2b4-0000-7000-8000-000000000009",
    });
  }, 15_000);

  it("[ADR-008 rule 9] keeps the queue wake-up URL off the public API", async () => {
    const response = await fetch(`${url}/internal/queue/nudge`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ queue: "m1.execute-run" }),
    });
    expect(response.status).toBe(404);
    await response.body?.cancel();
  });
});
