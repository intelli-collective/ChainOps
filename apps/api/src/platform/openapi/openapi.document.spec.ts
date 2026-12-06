import type { INestApplication } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createApi } from "../../main.js";
import { buildOpenApiDocument, zodSchemaConverter } from "./openapi.document.js";

// The committed file itself is compared by CI `openapi-drift` on the tsc build: SWC (used by
// vitest) emits different parameter metadata, so the document here is not byte-identical.
describe("OpenAPI document (T-P-015)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createApi();
  });

  afterAll(async () => {
    await app.close();
  });

  it("[AC-T-P-015-01] takes request bodies from the route's Zod schema, so a DTO change changes the file", () => {
    const body = buildOpenApiDocument(app).paths["/api/v1/auth/sign-up"]?.post?.requestBody;

    expect(body).toMatchObject({
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            required: ["fullName", "email", "password", "termsAccepted"],
            additionalProperties: false,
          },
        },
      },
    });
  });

  it("[AC-T-P-015-02] documents the /api/v1/health/live 200 body", () => {
    const ok = buildOpenApiDocument(app).paths["/api/v1/health/live"]?.get?.responses["200"];

    expect(ok).toMatchObject({
      content: {
        "application/json": {
          schema: { type: "object", properties: { status: { type: "string", enum: ["ok"] } } },
        },
      },
    });
  });

  it("names operations controller_method for the generated client", () => {
    const operation = buildOpenApiDocument(app).paths["/api/v1/health/live"]?.get;

    expect(operation?.operationId).toBe("HealthController_live");
  });

  it("leaves schemas from other Standard Schema vendors to Nest's converter", () => {
    const other = { "~standard": { version: 1, vendor: "other", validate: () => ({ value: 1 }) } };

    expect(zodSchemaConverter(other, { schemaType: "input" })).toBeUndefined();
    expect(zodSchemaConverter(z.string(), { schemaType: "output" })).toMatchObject({
      schema: { type: "string" },
    });
  });
});
