// @provider platform (lead, packages/contracts)
// @consumers tests only
import { describe, expect, it } from "vitest";
import {
  classifyArtifactKind,
  confirmationsOf,
  isConfirmed,
  REQUIRED_CONFIRMATIONS,
} from "./helpers.js";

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
