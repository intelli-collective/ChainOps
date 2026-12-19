import { describe, expect, it } from "vitest";
import { parseSlitherArgs, parseWorkspaceFile } from "./sandbox-args.js";

const ok = { target: ".", jsonOutPath: ".chainops-slither-1.json" };
const code = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
};

describe("RunSandbox arguments", () => {
  it("[C-008] accepts the one shape M4 sends", () => {
    expect(parseSlitherArgs("slither", ok)).toEqual({ jsonOutPath: ".chainops-slither-1.json" });
    expect(
      parseSlitherArgs("slither", { ...ok, excludeDetectors: [], filterPaths: [] }),
    ).toBeTruthy();
  });

  it.each([
    ["another tool", "solc", ok],
    ["another target", "slither", { ...ok, target: "contracts" }],
    ["a target that climbs", "slither", { ...ok, target: ".." }],
    ["a detector exclusion", "slither", { ...ok, excludeDetectors: ["reentrancy-eth"] }],
    ["a path filter", "slither", { ...ok, filterPaths: ["contracts/"] }],
    ["an unknown field", "slither", { ...ok, extra: ["--config-file", "x"] }],
    ["an output in a folder", "slither", { ...ok, jsonOutPath: "a/out.json" }],
    ["an output that climbs", "slither", { ...ok, jsonOutPath: "../out.json" }],
    ["an output that is not json", "slither", { ...ok, jsonOutPath: "out.txt" }],
    ["an output that looks like a flag", "slither", { ...ok, jsonOutPath: "--x.json" }],
  ])("[C-008] rejects %s", (_name, tool, args) => {
    expect(code(() => parseSlitherArgs(tool, args as never))).toBe("M1_SANDBOX_ARGS_REJECTED");
  });

  it.each([
    "../etc/passwd",
    "/etc/passwd",
    "contracts/../../x",
    "C:/x",
    "a//b",
    "",
    "a/./b",
    "a b",
    "a\0b",
    "a\\b",
  ])("[C-008] refuses to read %j", (path) => {
    expect(code(() => parseWorkspaceFile(path))).toBe("M1_SANDBOX_PATH_REJECTED");
  });

  it("[C-008] accepts a plain relative path", () => {
    expect(parseWorkspaceFile(".chainops-slither-1.json")).toBe(".chainops-slither-1.json");
    expect(parseWorkspaceFile("contracts/Escrow.sol")).toBe("contracts/Escrow.sol");
  });
});
