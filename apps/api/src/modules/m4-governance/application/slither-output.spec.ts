import { describe, expect, it } from "vitest";
import { readSlitherOutput } from "./slither-output.js";

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const run = (results: unknown, exitCode: number) =>
  readSlitherOutput(bytes({ success: true, error: null, results }), exitCode);
const summary = (text: string) => ({ console: { stdout: "", stderr: text } });
const clean = ". analyzed (3 contracts with 102 detectors), 0 result(s) found\n";
const unreadable = { failureReason: "unreadable_output" };

describe("readSlitherOutput zero-contract guard (D5)", () => {
  it("[INV-02] accepts a clean scan only when the summary shows contracts were analysed", () => {
    expect(run(summary(clean), 0)).toEqual({ detectors: [] });
    expect(run({ console: { stdout: clean, stderr: "" } }, 0)).toEqual({ detectors: [] });
  });

  it("[INV-02] refuses a forged build-info that analysed no contract", () => {
    // Real Slither 0.11.6 output for a forged empty build-info (experiment, 18 Dec).
    const forged = ". analyzed (0 contracts with 102 detectors), 0 result(s) found\n";
    expect(run(summary(forged), 0)).toEqual(unreadable);
  });

  it("[INV-02] refuses an empty result, which is what a forged build-info gave without the flag", () => {
    expect(run({}, 0)).toEqual(unreadable);
  });

  it.each([
    ["no detectors ran", ". analyzed (3 contracts with 0 detectors), 0 result(s) found\n"],
    ["findings are claimed", ". analyzed (3 contracts with 102 detectors), 2 result(s) found\n"],
    ["the line is missing", "nothing to see\n"],
  ])("[INV-02] refuses a summary where %s", (_label, text) => {
    expect(run(summary(text), 0)).toEqual(unreadable);
  });

  it("[INV-02] refuses a summary with the wrong shape or an exit code other than 0", () => {
    expect(run({ console: { stderr: clean } }, 0)).toEqual(unreadable);
    expect(run({ console: clean }, 0)).toEqual(unreadable);
    expect(run({ ...summary(clean), extra: 1 }, 0)).toEqual(unreadable);
    expect(run(summary(clean), 1)).toEqual(unreadable);
    expect(run(summary(clean), 255)).toEqual(unreadable);
  });

  it("keeps reading findings when the console summary is also present", () => {
    const detectors = [{ check: "reentrancy-eth", impact: "High", elements: [] }];
    expect(
      run(
        { detectors, ...summary(". analyzed (1 contracts with 102 detectors), 1 result(s) found") },
        255,
      ),
    ).toEqual({
      detectors,
    });
  });
});
