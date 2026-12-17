import type { IsoUtcString, m3, WatcherId } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { toWatcherDisplay } from "./watcher-display.js";

const view = (
  state: m3.WatcherStatusView["state"],
  pauseReason: m3.WatcherStatusView["pauseReason"] = null,
) =>
  ({
    watcherId: "019ae000-0000-7000-8000-000000000d01" as WatcherId,
    state,
    pauseReason,
    lastIndexedBlock: null,
    lagBlocks: null,
    updatedAt: "2026-10-26T14:32:00.000Z" as IsoUtcString,
  }) satisfies m3.WatcherStatusView;

describe("toWatcherDisplay", () => {
  it("[AC-#282-01] shows Not monitored when there is no watcher", () => {
    expect(toWatcherDisplay(null)).toEqual({ kind: "not_monitored" });
    expect(toWatcherDisplay(undefined)).toEqual({ kind: "not_monitored" });
  });

  it("[AC-#282-02] keeps M3's exact state name and pause reason", () => {
    expect(toWatcherDisplay(view("lagging"))).toEqual({
      kind: "state",
      state: "lagging",
      pauseReason: null,
    });
    expect(toWatcherDisplay(view("paused", "superseded"))).toEqual({
      kind: "state",
      state: "paused",
      pauseReason: "superseded",
    });
  });
});
