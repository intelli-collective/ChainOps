// Request correlation ID (ADR-007 rule 16, ADR-008 rule 26, BE-23).
import { randomUUID, randomUUIDv7 } from "node:crypto";
import type { IncomingMessage } from "node:http";

export const CORRELATION_HEADER = "X-Request-Id";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Called with randomUUID when crypto has no v7 (not expected on Node 24, kept for safety). */
function newCorrelationId(): string {
  return typeof randomUUIDv7 === "function" ? randomUUIDv7() : randomUUID();
}

/**
 * The request's correlation ID: Caddy's `X-Request-Id` when it is a UUID, else a new UUIDv7.
 * Stored on `req.id`, so pino-http and nestjs-cls (whichever middleware runs first) share it.
 * ASSUMPTION: only UUIDs are accepted from the header, because `CorrelationId` is a UUID in
 * packages/contracts (common/zod.ts). Any other value is replaced, never echoed back.
 */
export function correlationIdFor(req: IncomingMessage & { id?: unknown }): string {
  if (typeof req.id === "string" && UUID.test(req.id)) return req.id;
  const header = req.headers[CORRELATION_HEADER.toLowerCase()];
  const id =
    typeof header === "string" && UUID.test(header) ? header.toLowerCase() : newCorrelationId();
  req.id = id;
  return id;
}
