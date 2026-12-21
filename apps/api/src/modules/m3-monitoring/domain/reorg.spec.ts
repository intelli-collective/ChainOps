import type { BlockHash } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { findReorgAnchor, REORG_MAX_DEPTH } from "./reorg.js";

const h = (n: number, fork = "a") =>
  `0x${fork.repeat(2)}${n.toString(16).padStart(62, "0")}` as BlockHash;
const map = <T>(entries: [number, T][]) => new Map(entries.map(([k, v]) => [BigInt(k), v]));

describe("findReorgAnchor", () => {
  it("[AC-M3.2.F03-01] anchors on the newest stored block that still matches", () => {
    const result = findReorgAnchor({
      checkpoint: 120n,
      floor: 9n,
      stored: map([
        [100, h(100)],
        [110, h(110)],
        [118, h(118)],
      ]),
      chain: map([
        [100, h(100)],
        [110, h(110)],
        [118, h(118, "b")],
      ]),
    });
    expect(result).toEqual({ anchor: 110n, invalidBlocks: [118n] });
  });

  it("[AC-M3.2.F03-01] marks every replaced block after the anchor, oldest first", () => {
    const result = findReorgAnchor({
      checkpoint: 120n,
      floor: 9n,
      stored: map([
        [100, h(100)],
        [115, h(115)],
        [120, h(120)],
      ]),
      chain: map([
        [100, h(100)],
        [115, h(115, "b")],
        [120, h(120, "b")],
      ]),
    });
    expect(result).toEqual({ anchor: 100n, invalidBlocks: [115n, 120n] });
  });

  it("[AC-M3.2.F03-01] a quiet contract reconciles the whole 64-block window", () => {
    const result = findReorgAnchor({
      checkpoint: 500n,
      floor: 9n,
      stored: map([]),
      chain: map([]),
    });
    expect(result).toEqual({ anchor: 500n - REORG_MAX_DEPTH, invalidBlocks: [] });
  });

  it("[AC-M3.2.F03-01] never rewinds below the watcher start or beyond 64 blocks", () => {
    expect(
      findReorgAnchor({ checkpoint: 20n, floor: 9n, stored: map([]), chain: map([]) }).anchor,
    ).toBe(9n);
    const deep = findReorgAnchor({
      checkpoint: 200n,
      floor: 9n,
      stored: map([
        [100, h(100)],
        [190, h(190)],
      ]),
      chain: map([
        [100, h(100)],
        [190, h(190, "b")],
      ]),
    });
    expect(deep).toEqual({ anchor: 136n, invalidBlocks: [190n] });
  });

  it("[AC-M3.2.F03-01] a missing chain block counts as replaced", () => {
    const result = findReorgAnchor({
      checkpoint: 50n,
      floor: 9n,
      stored: map([
        [40, h(40)],
        [50, h(50)],
      ]),
      chain: map([
        [40, h(40)],
        [50, null],
      ]),
    });
    expect(result).toEqual({ anchor: 40n, invalidBlocks: [50n] });
  });
});
