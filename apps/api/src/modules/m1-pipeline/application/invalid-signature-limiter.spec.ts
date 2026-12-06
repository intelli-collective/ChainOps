import { ThrottlerStorageService } from "@nestjs/throttler";
import { afterEach, describe, expect, it } from "vitest";
import { INVALID_SIGNATURE_LIMIT, InvalidSignatureLimiter } from "./invalid-signature-limiter.js";

describe("InvalidSignatureLimiter", () => {
  const storage = new ThrottlerStorageService();
  const limiter = new InvalidSignatureLimiter(storage);

  afterEach(() => {
    storage.storage.clear();
  });

  it("[ADR-018 r2.4] refuses an IP only after it passes the failure limit", async () => {
    for (let i = 0; i < INVALID_SIGNATURE_LIMIT.limit; i += 1) {
      expect(await limiter.recordFailure("198.51.100.7")).toBeUndefined();
    }
    const retryAfter = await limiter.recordFailure("198.51.100.7");
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(INVALID_SIGNATURE_LIMIT.ttlMs / 1000);
  });

  it("[ADR-018 r2.4] keeps a separate count per IP", async () => {
    for (let i = 0; i <= INVALID_SIGNATURE_LIMIT.limit; i += 1) {
      await limiter.recordFailure("198.51.100.7");
    }
    expect(await limiter.recordFailure("203.0.113.9")).toBeUndefined();
  });
});
