import { describe, expect, it } from "vitest";
import { trackFinding } from "./finding-presence.js";

const track = (pattern: string) => trackFinding([...pattern].map((c) => c === "1"));

describe("finding presence across main scans (SM-5, ADR-027 rule 1)", () => {
  it("[AC-#222] is untracked when no scan reported it", () => {
    expect(track("")).toBeNull();
    expect(track("000")).toBeNull();
  });

  it("[AC-#222] is new when first seen, then still present", () => {
    expect(track("1")).toMatchObject({ presence: "new", firstSeen: 0, lastSeen: 0 });
    expect(track("011")).toMatchObject({ presence: "still_present", firstSeen: 1, lastSeen: 2 });
    expect(track("111")?.events).toEqual([
      { scan: 0, event: "first_seen" },
      { scan: 1, event: "still_present" },
      { scan: 2, event: "still_present" },
    ]);
  });

  it("[AC-#222] is fixed from the first scan that no longer reports it", () => {
    expect(track("1100")).toMatchObject({ presence: "fixed", lastSeen: 1, fixedIn: 2 });
    expect(track("1100")?.events).toEqual([
      { scan: 0, event: "first_seen" },
      { scan: 1, event: "still_present" },
      { scan: 2, event: "fixed" },
    ]);
  });

  it("[AC-#222] comes back as new with a reappeared entry, keeping first seen", () => {
    expect(track("101")).toMatchObject({ presence: "new", firstSeen: 0, fixedIn: null });
    expect(track("101")?.events.at(-1)).toEqual({ scan: 2, event: "reappeared" });
    expect(track("1011")).toMatchObject({ presence: "still_present" });
  });
});
