import type { IncomingMessage } from "node:http";
import { describe, expect, it } from "vitest";
import { correlationIdFor } from "./correlation-id.js";

const request = (headers: Record<string, string> = {}) =>
  ({ headers }) as unknown as IncomingMessage & { id?: unknown };

describe("correlation id", () => {
  it("[AC-T-P-011-03] keeps a UUID X-Request-Id from the proxy, lower-cased", () => {
    const req = request({ "x-request-id": "0193A2B4-0000-7000-8000-000000000001" });
    expect(correlationIdFor(req)).toBe("0193a2b4-0000-7000-8000-000000000001");
    expect(req.id).toBe("0193a2b4-0000-7000-8000-000000000001");
  });

  it("[AC-T-P-011-03] replaces a non-UUID header with a new UUIDv7, never echoing it", () => {
    const id = correlationIdFor(request({ "x-request-id": "<script>" }));
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("returns the same ID on a second call for the same request", () => {
    const req = request();
    expect(correlationIdFor(req)).toBe(correlationIdFor(req));
  });
});
