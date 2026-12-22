import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { describe, expect, it, vi } from "vitest";
import { securityHeaders } from "./security-headers.js";

function headersFor(url: string) {
  const request = new IncomingMessage(new Socket());
  request.url = url;
  const response = new ServerResponse(request);
  const next = vi.fn();
  securityHeaders(request, response, next);
  expect(next).toHaveBeenCalledOnce();
  return response.getHeaders();
}

describe("API security headers", () => {
  it.each(["/api/v1/health/live", "/nothing", "/api/docsx"])(
    "[AC-524-04] sets every header on %s",
    (url) => {
      expect(headersFor(url)).toMatchObject({
        "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY",
        "referrer-policy": "strict-origin-when-cross-origin",
      });
    },
  );

  it.each(["/api/docs", "/api/docs/swagger-ui.css", "/api/docs-json"])(
    "[AC-524-04] leaves the content policy off the docs page %s",
    (url) => {
      const headers = headersFor(url);
      expect(headers["content-security-policy"]).toBeUndefined();
      expect(headers["x-content-type-options"]).toBe("nosniff");
    },
  );
});
