import { describe, expect, it } from "vitest";
import { makeTar } from "../../../../test/support/m1/tar.js";
import { ArtifactTarError, readTarFiles, type TarLimits } from "./artifact-tar.js";

// AC IDs follow the list order of AC-M1.5.F01 in the requirements (the list is unnumbered).
const LIMITS: TarLimits = { maxTotalBytes: 1024, maxFileBytes: 256, maxFiles: 5 };
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const reason = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    if (error instanceof ArtifactTarError) return error.reason;
    throw error;
  }
  return null;
};

describe("readTarFiles (ADR-015 rule 11.2)", () => {
  it("[AC-M1.5.F01-02] reads regular files and skips directories", () => {
    const files = readTarFiles(
      makeTar([
        { path: "artifacts/", type: "5" },
        { path: "artifacts/a.json", content: "one" },
        { path: "./artifacts/b/c.json", content: "two" },
      ]),
      LIMITS,
    );
    expect(files.map((f) => [f.path, text(f.bytes)])).toEqual([
      ["artifacts/a.json", "one"],
      ["artifacts/b/c.json", "two"],
    ]);
  });

  it("reads a path that arrives in a PAX header", () => {
    const longName = `artifacts/${"d".repeat(150)}/x.json`;
    const files = readTarFiles(makeTar([{ path: longName, pax: true, content: "{}" }]), LIMITS);
    expect(files.map((f) => f.path)).toEqual([longName]);
  });

  it("[AC-M1.5.F01-03] refuses a symlink", () => {
    const tar = makeTar([{ path: "artifacts/evil.json", type: "2", linkName: "/etc/passwd" }]);
    expect(reason(() => readTarFiles(tar, LIMITS))).toBe("symlink");
  });

  it("refuses a hard link", () => {
    const tar = makeTar([{ path: "artifacts/evil.json", type: "1", linkName: "artifacts/a.json" }]);
    expect(reason(() => readTarFiles(tar, LIMITS))).toBe("symlink");
  });

  it("refuses a device file", () => {
    const tar = makeTar([{ path: "artifacts/dev", type: "3" }]);
    expect(reason(() => readTarFiles(tar, LIMITS))).toBe("unsupported_entry");
  });

  it.each([
    "../escape.json",
    "artifacts/../../escape.json",
    "/etc/passwd",
    "C:/win.json",
    "a\\b.json",
  ])("refuses the path %s", (path) => {
    expect(reason(() => readTarFiles(makeTar([{ path, content: "x" }]), LIMITS))).toBe(
      "unsafe_path",
    );
  });

  it("refuses a file over the per-file cap", () => {
    const tar = makeTar([{ path: "artifacts/big.json", content: "x".repeat(257) }]);
    expect(reason(() => readTarFiles(tar, LIMITS))).toBe("too_large");
  });

  it("refuses an archive over the total cap", () => {
    const tar = makeTar(
      [0, 1, 2, 3, 4].map((n) => ({ path: `artifacts/${n}.json`, content: "x".repeat(250) })),
    );
    expect(reason(() => readTarFiles(tar, { ...LIMITS, maxTotalBytes: 1000 }))).toBe("too_large");
  });

  it("refuses too many files", () => {
    const tar = makeTar(
      [0, 1, 2, 3, 4, 5].map((n) => ({ path: `artifacts/${n}.json`, content: "x" })),
    );
    expect(reason(() => readTarFiles(tar, LIMITS))).toBe("too_many_files");
  });

  it("refuses a path repeated in the archive", () => {
    const tar = makeTar([
      { path: "artifacts/a.json", content: "one" },
      { path: "artifacts/a.json", content: "two" },
    ]);
    expect(reason(() => readTarFiles(tar, LIMITS))).toBe("malformed");
  });

  it("refuses a damaged header and a truncated archive", () => {
    const tar = makeTar([{ path: "artifacts/a.json", content: "one" }]);
    const damaged = Uint8Array.from(tar);
    damaged[10] = 0x41;
    expect(reason(() => readTarFiles(damaged, LIMITS))).toBe("malformed");
    const truncated = makeTar([{ path: "artifacts/a.json", content: "x".repeat(200) }]).subarray(
      0,
      600,
    );
    expect(reason(() => readTarFiles(truncated, LIMITS))).toBe("malformed");
  });
});
