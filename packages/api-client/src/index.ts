// Typed browser client for /api/v1 (ADR-007 rule 15, API-22). `schema.ts` is generated from
// apps/api/openapi.json by `pnpm openapi:generate`; CI `openapi-drift` fails when it is stale.
import createClient from "openapi-fetch";
import type { paths } from "./schema.js";

export type { components, operations, paths } from "./schema.js";

/**
 * A client for the api. The default base URL is the same origin, so the session cookie is sent
 * and no other origin is called (API-22, ADR-003). Pass an absolute URL only outside the browser.
 */
export function createApiClient(baseUrl = "") {
  return createClient<paths>({ baseUrl, credentials: "same-origin" });
}

/** The web app's client: `api.GET("/api/v1/health/live")`. */
export const api = createApiClient();
