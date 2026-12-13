import type { WatcherState } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { watcherHealth, type WatcherHealthInput } from "./watcher-health.js";

const healthy: WatcherHealthInput = {
  previousState: "active",
  paused: false,
  permanentError: false,
  consecutiveRpcFailures: 0,
  hasSuccessfulPoll: true,
  lagBlocks: 0n,
  lagThresholdBlocks: 5n,
};

describe("watcher health (ADR-023 §2)", () => {
  it.each<WatcherState>(["starting", "active", "lagging", "disconnected", "error", "paused"])(
    "[AC-M3.1.F04-01] Paused takes precedence over every observation from %s",
    (previousState) => {
      expect(
        watcherHealth({
          ...healthy,
          previousState,
          paused: true,
          permanentError: true,
          consecutiveRpcFailures: 3,
          lagBlocks: 100n,
        }),
      ).toBe("paused");
    },
  );

  it("[AC-M3.1.F04-01] a permanent fault takes precedence over RPC failure", () => {
    expect(watcherHealth({ ...healthy, permanentError: true, consecutiveRpcFailures: 3 })).toBe(
      "error",
    );
  });

  it("[AC-M3.1.F03-02] three failures disconnect even before the first successful poll", () => {
    expect(watcherHealth({ ...healthy, hasSuccessfulPoll: false, consecutiveRpcFailures: 3 })).toBe(
      "disconnected",
    );
  });

  it.each([1, 2])("[AC-M3.1.F03-02] %i RPC failures do not prematurely disconnect", (failures) => {
    expect(watcherHealth({ ...healthy, consecutiveRpcFailures: failures })).toBe("active");
  });

  it("[AC-M3.1.F04-01] stays Starting until the first successful poll", () => {
    expect(
      watcherHealth({
        ...healthy,
        previousState: "starting",
        hasSuccessfulPoll: false,
        lagBlocks: null,
      }),
    ).toBe("starting");
  });

  it.each(["starting", "disconnected"] as const)(
    "[AC-M3.1.F04-01] a successful caught-up poll recovers %s to Active",
    (previousState) => {
      expect(watcherHealth({ ...healthy, previousState })).toBe("active");
    },
  );

  it.each([5n, 10n])("[AC-M3.1.F04-01] enters Lagging only above threshold %s", (threshold) => {
    expect(watcherHealth({ ...healthy, lagThresholdBlocks: threshold, lagBlocks: threshold })).toBe(
      "active",
    );
    expect(
      watcherHealth({ ...healthy, lagThresholdBlocks: threshold, lagBlocks: threshold + 1n }),
    ).toBe("lagging");
  });

  it.each([5n, 10n])("[AC-M3.1.F04-01] recovers Lagging at half threshold %s", (threshold) => {
    const input = { ...healthy, previousState: "lagging" as const, lagThresholdBlocks: threshold };
    expect(watcherHealth({ ...input, lagBlocks: threshold / 2n + 1n })).toBe("lagging");
    expect(watcherHealth({ ...input, lagBlocks: threshold / 2n })).toBe("active");
  });

  it("[AC-M3.1.F04-01] recovery can be Lagging when the successful poll is behind", () => {
    expect(watcherHealth({ ...healthy, previousState: "disconnected", lagBlocks: 6n })).toBe(
      "lagging",
    );
  });

  it.each(["lagging", "disconnected"] as const)(
    "[AC-M3.1.F04-01] does not report recovery from %s without a successful observation",
    (previousState) => {
      expect(watcherHealth({ ...healthy, previousState, lagBlocks: null })).toBe(previousState);
      expect(watcherHealth({ ...healthy, previousState, consecutiveRpcFailures: 1 })).toBe(
        previousState,
      );
    },
  );

  it.each([
    { lagThresholdBlocks: 0n },
    { lagBlocks: -1n },
    { consecutiveRpcFailures: -1 },
    { consecutiveRpcFailures: 0.5 },
  ])("[AC-M3.1.F04-01] rejects invalid health observations %o", (invalid) => {
    expect(() => watcherHealth({ ...healthy, ...invalid })).toThrow(RangeError);
  });
});
