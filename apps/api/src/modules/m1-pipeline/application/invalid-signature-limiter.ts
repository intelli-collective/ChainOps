import { Inject, Injectable } from "@nestjs/common";
import type { ThrottlerStorage } from "@nestjs/throttler";
import { PlatformError } from "../../../platform/errors/platform.error.js";

/** M1-local in-memory throttler storage (ADR-007 rule 13: one api instance, no shared store). */
export const INVALID_SIGNATURE_STORAGE = Symbol("m1.invalid-signature-storage");

/**
 * ADR-018 rule 2.4 limits only missing or wrong signatures per IP; ADR-007 rule 13 gives the
 * webhook route no general limit, so verified deliveries never count and are never refused.
 * ASSUMPTION: 300 failures per minute per IP, the ADR-007 rule 13 anonymous starting value
 * (PROPOSED); ADR-018 names no number. Change only these constants if the owner picks another.
 * ASSUMPTION: the key is `req.ip`; behind the proxy it is the proxy address until `trust proxy`
 * is set (T-P-029). Valid deliveries still pass then, because they are never limited.
 */
export const INVALID_SIGNATURE_LIMIT = { limit: 300, ttlMs: 60_000 } as const;

/** BE-15: thrown errors extend PlatformError; the catalogue maps the code to 429. */
export class InvalidSignatureRateLimitedError extends PlatformError {
  constructor(readonly retryAfterSeconds: number) {
    super("PLATFORM_RATE_LIMITED");
  }
}

@Injectable()
export class InvalidSignatureLimiter {
  constructor(@Inject(INVALID_SIGNATURE_STORAGE) private readonly storage: ThrottlerStorage) {}

  /** Counts one failed verification; returns the seconds to wait once the IP is over the limit. */
  async recordFailure(sourceIp: string | undefined): Promise<number | undefined> {
    const { limit, ttlMs } = INVALID_SIGNATURE_LIMIT;
    const record = await this.storage.increment(
      `github-webhook:${sourceIp ?? "unknown"}`,
      ttlMs,
      limit,
      ttlMs,
      "github-webhook-invalid-signature",
    );
    return record.isBlocked ? Math.max(1, record.timeToBlockExpire) : undefined;
  }
}
