import { describe, expect, it } from "vitest";
import { isLocked, lockoutDurationMs } from "./sign-in.rules.js";

const MINUTE_MS = 60_000;

describe("sign-in backoff rules", () => {
  it("[ADR-019 r5.2] no wait for the first four failures", () => {
    for (const count of [0, 1, 2, 3, 4]) expect(lockoutDurationMs(count)).toBe(0);
  });

  it("[ADR-019 r5.2] 1 minute at the 5th failure, doubling up to 15 minutes", () => {
    expect([5, 6, 7, 8, 9].map(lockoutDurationMs)).toEqual(
      [1, 2, 4, 8, 15].map((minutes) => minutes * MINUTE_MS),
    );
  });

  it("[ADR-019 r5.2] never a permanent lock, even after a very long streak", () => {
    for (const count of [10, 100, 10_000, Number.MAX_SAFE_INTEGER]) {
      expect(lockoutDurationMs(count)).toBe(15 * MINUTE_MS);
    }
  });

  it("[ADR-019 r5.2] locked only while locked_until is in the future", () => {
    const now = new Date("2026-12-05T12:00:00Z");
    expect(isLocked(null, now)).toBe(false);
    expect(isLocked(new Date(now.getTime() - 1), now)).toBe(false);
    expect(isLocked(now, now)).toBe(false);
    expect(isLocked(new Date(now.getTime() + 1), now)).toBe(true);
  });
});
