// Response headers for every API answer, errors and 404s included (ADR-021 r5.5).
// HSTS belongs to the TLS proxy (ADR-012 r7), so it is not set here.
import type { IncomingMessage, ServerResponse } from "node:http";

/** The API serves data only, so a browser may load nothing from its answers. */
const API_CSP = "default-src 'none'; frame-ancestors 'none'";

/** The docs page (local development only) is a web page and cannot work under the API policy. */
const DOCS_PATH = /^\/api\/docs(?:[/?-]|$)/;

export function securityHeaders(
  request: IncomingMessage,
  response: ServerResponse,
  next: () => void,
): void {
  // Express adds it before any middleware runs.
  response.removeHeader("x-powered-by");
  response.setHeader("x-content-type-options", "nosniff");
  response.setHeader("x-frame-options", "DENY");
  response.setHeader("referrer-policy", "strict-origin-when-cross-origin");
  if (!DOCS_PATH.test(request.url ?? "")) {
    response.setHeader("content-security-policy", API_CSP);
  }
  next();
}
