// OpenAPI document of the api, generated from the Nest controllers (ADR-007 rule 15, API-21).
// `pnpm openapi:generate` writes it to apps/api/openapi.json; CI `openapi-drift` fails when the
// committed file is stale (ADR-011 rule 1).
import type { INestApplication } from "@nestjs/common";
import {
  DocumentBuilder,
  SwaggerModule,
  type OpenAPIObject,
  type StandardSchemaConverter,
} from "@nestjs/swagger";
import { z } from "zod";
import { createSchema } from "zod-openapi";

/**
 * Converts the Zod schemas from packages/contracts that controllers pass to `@Body({ schema })`
 * and `@ApiResponse({ standardSchema })`. Other Standard Schema vendors fall back to Nest's own
 * converter.
 */
export const zodSchemaConverter: StandardSchemaConverter = (schema, { schemaType }) => {
  if (!(schema instanceof z.ZodType)) return undefined;
  return createSchema(schema, { io: schemaType, openapiVersion: "3.0.0" });
};

/** The document for an app that already has the `api/v1` prefix (`createApi`). */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder().setTitle("ChainOps API").setVersion("v1").build();
  return SwaggerModule.createDocument(app, config, {
    standardSchemaConverter: zodSchemaConverter,
    // Stable, readable names for the generated client: `HealthController_live`.
    operationIdFactory: (controllerKey, methodKey) => `${controllerKey}_${methodKey}`,
  });
}

/** The committed file format: two-space JSON with a final newline, as Prettier writes it. */
export function serializeOpenApiDocument(document: OpenAPIObject): string {
  return `${JSON.stringify(document, null, 2)}\n`;
}
