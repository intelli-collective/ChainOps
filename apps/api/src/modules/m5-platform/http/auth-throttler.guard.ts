// Per-IP throttling for the anonymous auth routes (ADR-019 rule 5.1/5.5, ADR-007 rule 13, API-20).
// `@nestjs/throttler` with in-memory storage: valid while there is one api instance
// (ADR-019 ASSUMPTION; Redis-backed storage is LATER, trigger: a second api instance).
import { Injectable, type ExecutionContext } from "@nestjs/common";
import { ThrottlerGuard, type ThrottlerLimitDetail } from "@nestjs/throttler";
import type { ServerResponse } from "node:http";

/** The named throttler of the auth routes (API-20). */
export const AUTH_THROTTLER = "auth";
const MINUTE_MS = 60_000;

/** ADR-019 rule 5.1: sign-in, 10 attempts per minute per IP. */
export const SIGN_IN_LIMIT = { [AUTH_THROTTLER]: { limit: 10, ttl: MINUTE_MS } } as const;

/**
 * ASSUMPTION: sign-up uses the sign-in value. ADR-019 rule 5.5 applies "the same pattern" to
 * sign-up but gives no number; change only this constant if the owner picks another one.
 */
export const SIGN_UP_LIMIT = { [AUTH_THROTTLER]: { limit: 10, ttl: MINUTE_MS } } as const;

/**
 * ADR-019 rule 5.5 applies the same pattern to invitation acceptance. ASSUMPTION: the sign-in
 * value, as for sign-up; preview uses it too, because it also answers to a token.
 */
export const INVITATION_LIMIT = { [AUTH_THROTTLER]: { limit: 10, ttl: MINUTE_MS } } as const;

/**
 * ADR-019 rule 5.5 applies the same pattern to verification resend. ASSUMPTION: the sign-in value;
 * the verify route uses it too, because it also answers to a token.
 */
export const VERIFICATION_LIMIT = { [AUTH_THROTTLER]: { limit: 10, ttl: MINUTE_MS } } as const;

/**
 * ADR-019 rule 5.5 applies the same pattern to reset requests. ASSUMPTION: the sign-in value;
 * the confirm route uses it too, because it also answers to a token. The per-account limit is
 * in PasswordResetService.
 */
export const RESET_LIMIT = { [AUTH_THROTTLER]: { limit: 10, ttl: MINUTE_MS } } as const;

/**
 * The library's guard, used per route (not as APP_GUARD): the global 300/min default
 * (ADR-007 rule 13) is platform wiring and comes with its own ticket.
 * A named throttler would answer `Retry-After-auth`; API-20 / ADR-007 rule 13 require the plain
 * `Retry-After` header, so it is set here before the 429 (PLATFORM_RATE_LIMITED) is thrown.
 * ASSUMPTION: the client IP is `req.ip`. Behind the reverse proxy it is the proxy's address until
 * `trust proxy` is set to that one hop (ADR-019 rule 5.4), which belongs with the Caddy ticket
 * (T-P-029); until then every proxied client shares one bucket.
 */
@Injectable()
export class AuthThrottlerGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const response = context.switchToHttp().getResponse<ServerResponse>();
    if (!response.headersSent) {
      response.setHeader("retry-after", String(Math.max(1, detail.timeToBlockExpire)));
    }
    return super.throwThrottlingException(context, detail);
  }
}
