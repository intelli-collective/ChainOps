import { SetMetadata } from "@nestjs/common";

/**
 * Marker for state-changing routes that skip the Fetch-Metadata / Origin CSRF check because
 * they are not called by a browser and verify their caller another way, e.g. the GitHub
 * webhook's HMAC (ADR-019 rule 3.3, ADR-018). Not a replacement for `@Public` or `@Requires`.
 */
export const CSRF_EXEMPT_ROUTE = "chainops.csrf-exempt-route";
export const CsrfExempt = (reason: string) => SetMetadata(CSRF_EXEMPT_ROUTE, reason);
