import { describe, expect, it } from "vitest";
import { occurrenceEffect, eventWindowStart, exceedsEventVolume } from "./alert-occurrence.js";

describe("alert occurrence decisions", () => {
  it.each([null, "open", "acknowledged", "resolved"] as const)(
    "[AC-M3.7.F01-01] replay has no effect with existing state %s",
    (state) => expect(occurrenceEffect(true, state)).toBe("skip"),
  );
  it.each(["open", "acknowledged"] as const)(
    "[AC-M3.7.F01-01] a fresh occurrence groups into %s without a new alert",
    (state) => expect(occurrenceEffect(false, state)).toBe("group"),
  );
  it("[AC-M3.7.F01-01] fresh occurrences create a new alert after resolution", () => {
    expect(occurrenceEffect(false, "resolved")).toBe("create");
    expect(occurrenceEffect(false, null)).toBe("create");
  });
  it("[AC-M3.7.F01-01] the exact UTC boundary belongs to the next window", () => {
    expect(eventWindowStart(new Date("2026-12-20T10:59:59.999Z"), 60).toISOString()).toBe(
      "2026-12-20T10:00:00.000Z",
    );
    expect(eventWindowStart(new Date("2026-12-20T11:00:00.000Z"), 60).toISOString()).toBe(
      "2026-12-20T11:00:00.000Z",
    );
    expect(eventWindowStart(new Date("2026-12-20T16:30:00+05:30"), 15).toISOString()).toBe(
      "2026-12-20T11:00:00.000Z",
    );
  });
  it("[AC-M3.7.F01-01] event volume is strict and preserves values beyond safe JS integers", () => {
    const threshold = 2n ** 100n;
    expect(exceedsEventVolume(threshold, threshold)).toBe(false);
    expect(exceedsEventVolume(threshold + 1n, threshold)).toBe(true);
    expect(exceedsEventVolume(0n, 0n)).toBe(false);
    expect(exceedsEventVolume(1n, 0n)).toBe(true);
  });
});
