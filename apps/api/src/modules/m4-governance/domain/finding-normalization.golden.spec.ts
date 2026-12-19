// Golden test: real Slither 0.11.6 output for ChainVault (see test/fixtures/slither/README.md).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readSlitherOutput } from "../application/slither-output.js";
import { normalizeDetectors, type ScanObservation } from "./finding-normalization.js";

const bytes = readFileSync(
  new URL("../../../../test/fixtures/slither/chainvault-slither-0.11.6.json", import.meta.url),
);

function observations(): ScanObservation[] {
  const output = readSlitherOutput(bytes, 255);
  if (!("detectors" in output)) throw new Error("Expected readable Slither output");
  const result = normalizeDetectors(output.detectors);
  if (result === null) throw new Error("Expected normalizable detectors");
  return result;
}

describe("ChainVault golden scan", () => {
  it("[AC-M4.1.F02-01] normalizes the real output into the documented counts", () => {
    const found = observations();
    const bySeverity = (severity: string) => found.filter((o) => o.severity === severity);
    expect(found).toHaveLength(8);
    expect(bySeverity("high").map((o) => o.detector)).toEqual(["reentrancy-eth"]);
    expect(bySeverity("medium").map((o) => o.detector)).toEqual([
      "incorrect-equality",
      "incorrect-equality",
    ]);
    expect(bySeverity("low").map((o) => o.detector)).toEqual(["reentrancy-events"]);
    expect(bySeverity("informational")).toHaveLength(4);
    expect(bySeverity("optimization")).toHaveLength(0);
  });

  it("keeps sandbox and absolute paths out of the observations", () => {
    const text = JSON.stringify(observations());
    expect(text).not.toContain("/workspace");
    expect(text).not.toMatch(/"file":"\//);
    // The recorded run used a project in /workspace/hh3, so the repository path keeps that folder.
    for (const o of observations())
      if (o.file !== null) expect(o.file).toMatch(/^hh3\/contracts\//);
  });

  it("is deterministic and keeps unique fingerprints for distinct findings", () => {
    const first = observations();
    expect(observations()).toEqual(first);
    expect(first.map((o) => o.ordinal)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(new Set(first.map((o) => o.fingerprint)).size).toBe(first.length);
  });

  it("marks the test-file findings so they can be told apart from project code", () => {
    const tests = observations().filter((o) => o.file?.endsWith(".t.sol"));
    expect(tests.length).toBeGreaterThan(0);
  });
});
