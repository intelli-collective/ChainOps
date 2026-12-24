// @provider platform (lead, packages/contracts)
// @consumers tests only
import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  classifyArtifactKind,
  confirmationsOf,
  isConfirmed,
  REQUIRED_CONFIRMATIONS,
  sha256OfStoredBytes,
  toCsvCell,
} from "./helpers.js";
import { sha256Portable } from "./sha256-portable.js";

// AC IDs: the ticket's acceptance list is unnumbered, so tests use AC-T-P-005-<n> in list order.
describe("confirmationsOf / isConfirmed (ADR-023 rule 4)", () => {
  it("[AC-T-P-005-02] c = head - b + 1: the block itself is 1 confirmation", () => {
    expect(confirmationsOf(100n, 100n)).toBe(1n);
    expect(confirmationsOf(101n, 100n)).toBe(2n);
    expect(confirmationsOf(0n, 0n)).toBe(1n);
  });

  it("[AC-T-P-005-02] head below the block gives 0, never negative", () => {
    expect(confirmationsOf(99n, 100n)).toBe(0n);
    expect(confirmationsOf(0n, 5n)).toBe(0n);
  });

  it("[AC-T-P-005-02] boundary N-1, N, N+1 for Sepolia (N = 2)", () => {
    const n = REQUIRED_CONFIRMATIONS.sepolia;
    expect(n).toBe(2n);
    expect(isConfirmed(100n, 100n, n)).toBe(false); // c = 1
    expect(isConfirmed(101n, 100n, n)).toBe(true); // c = 2
    expect(isConfirmed(102n, 100n, n)).toBe(true); // c = 3
  });

  it("[AC-T-P-005-02] Local (N = 1) is confirmed in its own block, not before", () => {
    const n = REQUIRED_CONFIRMATIONS.local_hardhat;
    expect(n).toBe(1n);
    expect(isConfirmed(100n, 100n, n)).toBe(true);
    expect(isConfirmed(99n, 100n, n)).toBe(false);
  });

  it("[AC-T-P-005-02] works beyond Number.MAX_SAFE_INTEGER", () => {
    const b = 2n ** 63n;
    expect(confirmationsOf(b + 1n, b)).toBe(2n);
  });

  it("[AC-T-P-005-02] required below 1 is a programmer error", () => {
    expect(() => isConfirmed(100n, 100n, 0n)).toThrow(RangeError);
  });
});

describe("classifyArtifactKind (ADR-026 rule 6.2)", () => {
  it.each([
    ["test/Token.sol", "Token"],
    ["contracts/test/Helper.sol", "Helper"],
    ["contracts/mocks/Thing.sol", "Thing"],
    ["contracts/MockToken.sol", "Token"],
    ["contracts/Token.sol", "TokenMock"],
    ["contracts/Token.t.sol", "TokenTest"],
    ["./test/Token.sol", "Token"],
    ["contracts\\mocks\\Thing.sol", "Thing"],
  ])("[AC-T-P-005-02] %s / %s is test_only", (path, name) => {
    expect(classifyArtifactKind(path, name)).toBe("test_only");
  });

  it.each([
    ["contracts/Token.sol", "Token"],
    ["contracts/testing/Token.sol", "Token"],
    ["contracts/Vault.sol", "mockVault"],
    ["contracts/protest/Token.sol", "Token"],
    ["src/test/Token.sol", "Token"],
    ["contracts/Token.sol.t", "Token"],
  ])("[AC-T-P-005-02] %s / %s is deployable", (path, name) => {
    expect(classifyArtifactKind(path, name)).toBe("deployable");
  });
});

describe("sha256OfStoredBytes and sha256Portable (ADR-026 rule 6.1)", () => {
  const hex = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
  const implementations = [
    ["sha256OfStoredBytes", sha256OfStoredBytes],
    ["sha256Portable", sha256Portable],
  ] as const;

  describe.each(implementations)("%s", (_name, sha256) => {
    it("[AC-M1.5.F01-01] matches the published SHA-256 vectors", () => {
      expect(sha256(new Uint8Array())).toBe(
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      );
      expect(sha256(new TextEncoder().encode("abc"))).toBe(
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      );
    });

    it("[AC-M1.5.F01-01] matches node:crypto around every padding boundary", () => {
      for (let length = 0; length <= 200; length += 1) {
        const bytes = randomBytes(length);
        expect(sha256(bytes)).toBe(hex(bytes));
      }
    });

    it("[AC-M1.5.F01-01] matches node:crypto on a large file", () => {
      const bytes = randomBytes(3 * 1024 * 1024 + 17);
      expect(sha256(bytes)).toBe(hex(bytes));
    });

    it("[AC-M1.5.F01-01] returns 64 lowercase hex characters", () => {
      expect(sha256(randomBytes(5))).toMatch(/^[0-9a-f]{64}$/);
    });
  });
});

describe("toCsvCell (ADR-021 rule 5.1)", () => {
  it("[#277] every field is quoted", () => {
    expect(toCsvCell("Escrow")).toBe('"Escrow"');
    expect(toCsvCell("")).toBe('""');
  });

  it("[#277] embedded quotes are doubled", () => {
    expect(toCsvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it.each([["=cmd"], ["+1"], ["-1"], ["@SUM(A1)"], ["\tcmd"], ["\rcmd"], ["\ncmd"]])(
    "[#277] a cell starting with %s is escaped with a leading apostrophe",
    (value) => {
      expect(toCsvCell(value)).toBe(`"'${value}"`);
    },
  );

  it("[#277] full-width formula prefixes are escaped too", () => {
    expect(toCsvCell("＝cmd")).toBe('"\'＝cmd"');
    expect(toCsvCell("＋cmd")).toBe('"\'＋cmd"');
    expect(toCsvCell("－cmd")).toBe('"\'－cmd"');
    expect(toCsvCell("＠cmd")).toBe('"\'＠cmd"');
  });

  it("[#277] a dangerous prefix with embedded quotes escapes both", () => {
    expect(toCsvCell('=HYPERLINK("http://evil")')).toBe('"\'=HYPERLINK(""http://evil"")"');
  });

  it("[#277] a value with no dangerous prefix is left as-is, only quoted", () => {
    expect(toCsvCell("0x1234")).toBe('"0x1234"');
    expect(toCsvCell("7,842,311")).toBe('"7,842,311"');
  });
});
