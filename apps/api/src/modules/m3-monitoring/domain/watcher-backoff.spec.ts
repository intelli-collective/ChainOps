import { describe, expect, it } from "vitest";
import {
  backoffDelayMs,
  failureIncidentStatus,
  WATCHER_FAILURE_MAX_RETRIES,
} from "./watcher-backoff.js";

describe("backoffDelayMs", () => {
  it.each([
    [1, 2_000],
    [2, 4_000],
    [3, 8_000],
    [4, 16_000],
    [5, 32_000],
    [6, 64_000],
    [7, 128_000],
    [8, 256_000],
    [9, 300_000],
    [10, 300_000],
  ])("attempt %i backs off %ims", (attempt, expected) => {
    expect(backoffDelayMs(attempt)).toBe(expected);
  });
  it.each([0, -1, 1.5, Number.NaN])("rejects a non-positive-integer attempt (%s)", (attempt) => {
    expect(() => backoffDelayMs(attempt)).toThrow(RangeError);
  });
});

describe("failureIncidentStatus", () => {
  it("is Error on the first failure (retryCount 0)", () => {
    expect(failureIncidentStatus(0n)).toBe("error");
  });
  it.each([1n, 2n, BigInt(WATCHER_FAILURE_MAX_RETRIES) - 1n])(
    "is Retrying while under the retry cap (retryCount %s)",
    (retryCount) => {
      expect(failureIncidentStatus(retryCount)).toBe("retrying");
    },
  );
  it.each([BigInt(WATCHER_FAILURE_MAX_RETRIES), BigInt(WATCHER_FAILURE_MAX_RETRIES) + 1n, 100n])(
    "is Error at or beyond the retry cap (retryCount %s)",
    (retryCount) => {
      expect(failureIncidentStatus(retryCount)).toBe("error");
    },
  );
  it("rejects a negative retry count", () => {
    expect(() => failureIncidentStatus(-1n)).toThrow(RangeError);
  });
});
