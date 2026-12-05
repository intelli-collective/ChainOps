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

  it.each(["/api/v1/unknown", "/unknown"])("answers %s with a JSON 404", async (path) => {
    const response = await fetch(`${url}${path}`);

    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toMatchObject({ statusCode: 404 });
  });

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
