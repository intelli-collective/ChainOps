import { sha256OfStoredBytes } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import {
  hardhatArtifactEntries,
  SOLC_VERSION,
} from "../../../../test/support/m1/hardhat-artifacts.js";
import { makeTar } from "../../../../test/support/m1/tar.js";
import { ArtifactExtractionError, extractHardhatArtifacts } from "./artifact-extraction.js";
import { readTarFiles } from "./artifact-tar.js";

const LIMITS = { maxTotalBytes: 1_000_000, maxFileBytes: 100_000, maxFiles: 100 };
const extract = (entries: Parameters<typeof makeTar>[0]) =>
  extractHardhatArtifacts(readTarFiles(makeTar(entries), LIMITS));

describe("extractHardhatArtifacts (ADR-026 rule 6)", () => {
  const contracts = [
    { sourceName: "contracts/Escrow.sol", contractName: "Escrow" },
    { sourceName: "contracts/mocks/MockToken.sol", contractName: "MockToken" },
    { sourceName: "contracts/IEscrow.sol", contractName: "IEscrow", bytecode: "0x" },
    { sourceName: "test/Vault.t.sol", contractName: "VaultTest" },
  ];

  it("[AC-M1.5.F01-01] lists each contract with its SHA-256, compiler and Kind", () => {
    const result = extract(hardhatArtifactEntries(contracts));
    expect(result.map((a) => [a.sourceFile, a.contractName, a.kind, a.compilerVersion])).toEqual([
      ["contracts/Escrow.sol", "Escrow", "deployable", SOLC_VERSION],
      ["contracts/mocks/MockToken.sol", "MockToken", "test_only", SOLC_VERSION],
      ["test/Vault.t.sol", "VaultTest", "test_only", SOLC_VERSION],
    ]);
    for (const artifact of result) {
      expect(artifact.sha256).toBe(sha256OfStoredBytes(artifact.bytes));
      expect(artifact.sizeBytes).toBe(artifact.bytes.length);
      expect(artifact.compilerSettings).toEqual({ optimizer: { enabled: true, runs: 200 } });
    }
  });

  it("[AC-M1.5.F01-01] an interface with empty bytecode is not stored (rule 6.3)", () => {
    const names = extract(hardhatArtifactEntries(contracts)).map((a) => a.contractName);
    expect(names).not.toContain("IEscrow");
  });

  it("fails when the build-info is missing, so no half set is stored (rule 6.4)", () => {
    const entries = hardhatArtifactEntries(contracts).filter(
      (e) => !e.path.includes("build-info/0"),
    );
    expect(() => extract(entries)).toThrowError(
      expect.objectContaining({ reason: "build_info_missing" }) as ArtifactExtractionError,
    );
  });

  it("fails when the build-info path points outside build-info", () => {
    const entries = hardhatArtifactEntries(contracts.slice(0, 1)).map((entry) =>
      entry.path.endsWith(".dbg.json")
        ? { ...entry, content: JSON.stringify({ buildInfo: "../../../etc/passwd" }) }
        : entry,
    );
    expect(() => extract(entries)).toThrowError(ArtifactExtractionError);
  });

  it("fails when an artifact says it belongs elsewhere", () => {
    const entries = hardhatArtifactEntries(contracts.slice(0, 1)).map((entry) =>
      entry.path.endsWith("Escrow.json")
        ? { ...entry, path: "artifacts/contracts/Escrow.sol/Other.json" }
        : entry,
    );
    expect(() => extract(entries)).toThrowError(
      expect.objectContaining({ reason: "mismatch" }) as ArtifactExtractionError,
    );
  });

  it.each([
    ["bytecode that is not hex", { bytecode: "0xZZ" }],
    ["an unknown ABI item type", { abi: [{ type: "selfdestruct" }] }],
    ["an ABI name with markup", { abi: [{ type: "function", name: "<script>" }] }],
    ["too many ABI entries", { abi: Array.from({ length: 501 }, () => ({ type: "fallback" })) }],
  ])("[ADR-021 3.1] refuses %s", (_label, override) => {
    const entries = hardhatArtifactEntries([
      { sourceName: "contracts/Escrow.sol", contractName: "Escrow", ...override },
    ]);
    expect(() => extract(entries)).toThrowError(
      expect.objectContaining({ reason: "unreadable_artifact" }) as ArtifactExtractionError,
    );
  });

  it("refuses an ABI nested deeper than 8 levels", () => {
    let parameter: object = { name: "x", type: "uint256" };
    for (let depth = 0; depth < 9; depth += 1) {
      parameter = { name: "x", type: "tuple", components: [parameter] };
    }
    const entries = hardhatArtifactEntries([
      {
        sourceName: "contracts/Escrow.sol",
        contractName: "Escrow",
        abi: [{ type: "function", name: "f", inputs: [parameter] }],
      },
    ]);
    expect(() => extract(entries)).toThrowError(ArtifactExtractionError);
  });

  it("an archive with no contracts gives an empty list", () => {
    expect(extract([{ path: "artifacts/", type: "5" }])).toEqual([]);
  });
});
