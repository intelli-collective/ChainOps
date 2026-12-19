import { describe, expect, it } from "vitest";
import {
  MAX_ELEMENTS,
  MAX_OBSERVATIONS,
  normalizeDetectors,
  type ScanObservation,
} from "./finding-normalization.js";

const contract = { type: "contract", name: "Escrow" };
// Slither runs from the project's directory: `filename_relative` is project-relative and
// `filename_absolute` is where the sandbox mounts the file. `base` is the project's directory.
const at = (file: string, ...lines: number[]) => ({
  filename_relative: file,
  filename_absolute: `/workspace/${file}`,
  lines,
  is_dependency: false,
});
const fn = (signature: string, line: number) => ({
  type: "function",
  name: signature.split("(")[0],
  source_mapping: at("contracts/Escrow.sol", line, line + 1),
  type_specific_fields: { parent: contract, signature },
});
const node = (name: string, signature: string, line: number) => ({
  type: "node",
  name,
  source_mapping: at("contracts/Escrow.sol", line),
  type_specific_fields: { parent: fn(signature, line - 2) },
});
const detector = (over: Record<string, unknown> = {}) => ({
  check: "reentrancy-eth",
  impact: "High",
  confidence: "Medium",
  description: "Reentrancy in Escrow.release() (contracts/Escrow.sol#44-51):\n\tdetail",
  elements: [fn("release()", 44), node("settled = true", "release()", 49)],
  ...over,
});

function one(input: unknown): ScanObservation {
  const [observation] = normalizeDetectors([input]) ?? [];
  if (!observation) throw new Error("expected an observation");
  return observation;
}

describe("normalizeDetectors", () => {
  it("[AC-M4.1.F02-01] maps a result to a located observation", () => {
    expect(one(detector())).toMatchObject({
      ordinal: 1,
      detector: "reentrancy-eth",
      severity: "high",
      confidence: "medium",
      title: "Reentrancy eth",
      description: "Reentrancy in Escrow.release() (contracts/Escrow.sol#44-51):",
      file: "contracts/Escrow.sol",
      line: 44,
      contract: "Escrow",
      functionSignature: "release()",
      origin: "project",
      fingerprintVersion: 1,
    });
  });

  it.each([
    ["High", "high"],
    ["Medium", "medium"],
    ["Low", "low"],
    ["Informational", "informational"],
    ["Optimization", "optimization"],
  ])("[AC-M4.1.F02-01] maps impact %s, independent of confidence", (impact, severity) => {
    expect(one(detector({ impact, confidence: "Low" }))).toMatchObject({
      severity,
      confidence: "low",
    });
  });

  it("keeps the fingerprint when only line numbers or element order change", () => {
    const moved = detector({
      description: "Reentrancy in Escrow.release() (contracts/Escrow.sol#47-54):",
      elements: [node("settled = true", "release()", 52), fn("release()", 47)],
    });
    expect(one(moved).fingerprint).toBe(one(detector()).fingerprint);
  });

  it("separates overloads and different expressions in one function", () => {
    const fingerprints = [
      detector(),
      detector({ elements: [fn("release(uint256)", 44)] }),
      detector({ elements: [fn("release()", 44), node("settled = false", "release()", 49)] }),
    ].map((input) => one(input).fingerprint);
    expect(new Set(fingerprints).size).toBe(3);
  });

  it("keeps duplicate results as separate observations in an input-independent order", () => {
    const first = detector();
    const second = detector({ check: "low-level-calls", impact: "Informational" });
    const forward = normalizeDetectors([first, second, first]);
    expect(forward).toEqual(normalizeDetectors([first, first, second]));
    expect(forward?.map((item) => item.ordinal)).toEqual([1, 2, 3]);
    expect(forward?.filter((item) => item.detector === "reentrancy-eth")).toHaveLength(2);
  });

  it("keeps a result without contract or location, and invents nothing", () => {
    const pragma = detector({ elements: [{ type: "pragma", name: "^0.8.0" }] });
    expect(one(pragma)).toMatchObject({
      file: null,
      line: null,
      contract: null,
      functionSignature: null,
      origin: "unknown",
    });
    expect(one(detector({ elements: [] }))).toMatchObject({ file: null, line: null });
  });

  it("reports dependency and mixed origin without changing severity", () => {
    const dependency = {
      ...fn("release()", 44),
      source_mapping: { ...at("node_modules/x/A.sol", 1), is_dependency: true },
    };
    expect(one(detector({ elements: [dependency] }))).toMatchObject({
      origin: "dependency",
      severity: "high",
    });
    expect(one(detector({ elements: [dependency, fn("release()", 44)] })).origin).toBe("mixed");
  });

  const mapped = (mapping: Record<string, unknown>) => [
    {
      type: "contract",
      name: "A",
      source_mapping: { lines: [3], is_dependency: false, ...mapping },
    },
  ];

  it("[T-23] takes the repository-relative path of a nested project from the absolute path", () => {
    const nested = mapped({
      filename_relative: "contracts/Escrow.sol",
      filename_absolute: "/workspace/packages/c/contracts/Escrow.sol",
    });
    const root = mapped({
      filename_relative: "contracts/Escrow.sol",
      filename_absolute: "/workspace/contracts/Escrow.sol",
    });
    const a = one(detector({ elements: nested }));
    expect(a.file).toBe("packages/c/contracts/Escrow.sol");
    expect(one(detector({ elements: nested })).fingerprint).toBe(a.fingerprint);
    // The same contract file in another project directory is a different finding.
    expect(one(detector({ elements: root })).file).toBe("contracts/Escrow.sol");
    expect(one(detector({ elements: root })).fingerprint).not.toBe(a.fingerprint);
  });

  it.each([
    ["no absolute path", { filename_relative: "contracts/A.sol" }],
    [
      "an absolute path outside the workspace",
      { filename_relative: "A.sol", filename_absolute: "/etc/A.sol" },
    ],
    [
      "a lookalike of the workspace",
      { filename_relative: "A.sol", filename_absolute: "/workspace-evil/A.sol" },
    ],
    [
      "a traversal below the workspace",
      { filename_relative: "A.sol", filename_absolute: "/workspace/../etc/A.sol" },
    ],
    ["an empty segment", { filename_relative: "A.sol", filename_absolute: "/workspace/a//A.sol" }],
    [
      "a relative name that is not the tail of the absolute path",
      {
        filename_relative: "contracts/Escrow.sol",
        filename_absolute: "/workspace/other/Vault.sol",
      },
    ],
    [
      "a relative name that only ends with the same letters",
      { filename_relative: "Escrow.sol", filename_absolute: "/workspace/contracts/MyEscrow.sol" },
    ],
  ])("[T-23] refuses ambiguous evidence: %s", (_label, mapping) => {
    expect(normalizeDetectors([detector({ elements: mapped(mapping) })])).toBeNull();
  });

  it("[T-23] keeps a result without a location when the mapping has no file name", () => {
    expect(one(detector({ elements: mapped({}) })).file).toBeNull();
  });

  it.each([
    "/workspace/contracts/A.sol",
    "../A.sol",
    "contracts/../A.sol",
    "./A.sol",
    "C:/A.sol",
    "contracts\\A.sol",
    "contracts/A\u0000.sol",
  ])("[AC-M4.1.F01-02] refuses the unsafe path %s", (file) => {
    const elements = [{ type: "contract", name: "A", source_mapping: at(file, 1) }];
    expect(normalizeDetectors([detector({ elements })])).toBeNull();
  });

  it.each([
    ["unknown severity", { impact: "Critical" }],
    ["unknown confidence", { confidence: "Certain" }],
    ["missing confidence", { confidence: undefined }],
    ["blank check", { check: " " }],
    ["check with markup", { check: "<script>" }],
    ["blank description", { description: "  " }],
    ["no elements field", { elements: undefined }],
    ["zero line", { elements: [{ type: "node", name: "a", source_mapping: { lines: [0] } }] }],
    ["too many elements", { elements: Array(MAX_ELEMENTS + 1).fill(fn("a()", 1)) }],
  ])("[AC-M4.1.F01-02] one unreadable result (%s) fails the whole scan", (_name, over) => {
    expect(normalizeDetectors([detector(), detector(over)])).toBeNull();
  });

  it("refuses more results than the limit instead of dropping any", () => {
    expect(normalizeDetectors(Array(MAX_OBSERVATIONS + 1).fill(detector()))).toBeNull();
  });

  it("accepts an unknown but well-formed detector name", () => {
    expect(one(detector({ check: "brand-new-check" })).title).toBe("Brand new check");
  });

  it("never keeps string literals or long hex values from source expressions", () => {
    const secret = `0x${"ab".repeat(32)}`;
    const observation = one(
      detector({
        description: `key "hunter2" is ${secret}`,
        elements: [node(`k = ${secret} + "hunter2"`, "release()", 49)],
      }),
    );
    const stored = JSON.stringify(observation);
    expect(stored).not.toContain("hunter2");
    expect(stored).not.toContain("abababab");
  });

  it("replaces an over-long name with its hash instead of cutting it", () => {
    const [a, b] = ["x", "y"].map((tail) =>
      one(detector({ elements: [node(`${"g".repeat(400)}${tail}`, "release()", 49)] })),
    );
    expect(a?.evidence[0]?.[1]).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(a?.fingerprint).not.toBe(b?.fingerprint);
  });
});
