import { describe, expect, it } from "vitest";
import { compareScans, comparability } from "./scan-comparison.js";

const obs = (ordinal: number, fingerprint: string) => ({ ordinal, fingerprint });

describe("scan comparison", () => {
  it("[#538] splits findings into new, still present and fixed by fingerprint", () => {
    const result = compareScans(
      [obs(1, "a"), obs(2, "b"), obs(3, "d")],
      [obs(1, "a"), obs(2, "c")],
    );
    expect(result.added.map((g) => g.observation.fingerprint)).toEqual(["b", "d"]);
    expect(result.persistent.map((g) => g.observation.fingerprint)).toEqual(["a"]);
    expect(result.fixed.map((g) => g.observation.fingerprint)).toEqual(["c"]);
  });

  it("[#538] does not rely on counts: one swapped finding is one new and one fixed", () => {
    const result = compareScans([obs(1, "b")], [obs(1, "a")]);
    expect([result.added.length, result.fixed.length, result.persistent.length]).toEqual([1, 1, 0]);
  });

  it("[#538] groups duplicate fingerprints and keeps the lowest ordinal", () => {
    const result = compareScans([obs(5, "a"), obs(2, "a"), obs(3, "a")], []);
    expect(result.added).toEqual([{ observation: obs(2, "a"), occurrences: 3 }]);
  });

  it("[#538] identical scans change nothing", () => {
    const same = [obs(1, "a"), obs(2, "b")];
    const result = compareScans(same, same);
    expect([result.added.length, result.fixed.length, result.persistent.length]).toEqual([0, 0, 2]);
  });
});

describe("comparability", () => {
  const ok = { status: "succeeded", toolVersion: "0.11.6", fingerprintVersions: [1] };

  it("[AC-M4.2.F01-04] a scan that did not succeed is never compared", () => {
    expect(comparability({ ...ok, status: "failed" }, ok)).toEqual({
      comparable: false,
      reason: "scan_not_succeeded",
    });
  });

  it("[#538] says so when there is nothing to compare with", () => {
    expect(comparability(ok, undefined)).toEqual({ comparable: false, reason: "no_baseline" });
  });

  it("[#538] different fingerprint versions are not comparable", () => {
    expect(comparability(ok, { ...ok, fingerprintVersions: [2] })).toEqual({
      comparable: false,
      reason: "fingerprint_version_changed",
    });
  });

  it("[#538] a changed Slither version is comparable with a caveat", () => {
    expect(comparability(ok, { ...ok, toolVersion: "0.11.3" })).toEqual({
      comparable: true,
      caveats: ["slither_version_changed"],
    });
    expect(comparability(ok, ok)).toEqual({ comparable: true, caveats: [] });
  });
});
