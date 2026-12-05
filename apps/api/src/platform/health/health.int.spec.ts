import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, inject, it, vi } from "vitest";
import { createApi } from "../../main.js";
import { QueueService } from "../queue/queue.service.js";

describe("api health against PostgreSQL 18", () => {
  let app: INestApplication;
  let url: string;

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", inject("databaseUrl"));
    app = await createApi();
    await app.get(QueueService).start();
    await app.listen(0, "127.0.0.1");
    url = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it("[AC-T-P-009-03] is ready once the database answers and the queue runs", async () => {
    const response = await fetch(`${url}/api/v1/health/ready`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
  });
});
