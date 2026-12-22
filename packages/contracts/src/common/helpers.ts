// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3
// C-036 shared pure helpers. Both sides of a check MUST use these (contracts.d.ts §9).
// Deferred: toWatcherDisplay (needs M3's WatcherStatusView, T-P-006).
import type { Sha256Hex } from "./brands.js";
import type { ArtifactKind, Network } from "./enums.js";
import { sha256Portable } from "./sha256-portable.js";

/**
 * Minimum confirmations per network: Local 1, Sepolia 2 (ADR-023 rule 4.2, BR-008).
 * A watcher may raise N, never lower it.
 * ASSUMPTION: the constant name is new; the values are DECIDED.
 */
export const REQUIRED_CONFIRMATIONS: Readonly<Record<Network, bigint>> = {
  local_hardhat: 1n,
  sepolia: 2n,
};

/**
 * Confirmations of block b at head (ADR-023 rule 4.1): c = head − b + 1.
 * ASSUMPTION: a head below the block (e.g. after a Local reset) gives 0, never a negative count.
 */
export function confirmationsOf(head: bigint, blockNumber: bigint): bigint {
  const c = head - blockNumber + 1n;
  return c > 0n ? c : 0n;
}

/** True when block b has at least `required` confirmations at head (ADR-023 rule 4.1). */
export function isConfirmed(head: bigint, blockNumber: bigint, required: bigint): boolean {
  if (required < 1n) {
    throw new RangeError("required confirmations must be at least 1");
  }
  return confirmationsOf(head, blockNumber) >= required;
}

const TEST_ONLY_DIRS = ["test/", "contracts/test/", "contracts/mocks/"] as const;

/**
 * Artifact Kind rule (ADR-026 rule 6.2, Gate1 OQ-30): Test only when the source path is under
 * `test/`, `contracts/test/` or `contracts/mocks/`, or the file or contract name contains `Mock`,
 * or the file ends in `.t.sol`. Otherwise Deployable.
 * ASSUMPTION: `sourcePath` is relative to the repository root (Hardhat source name). `./` and
 * Windows separators are normalised; "contains `Mock`" is case-sensitive, as written.
 */
export function classifyArtifactKind(sourcePath: string, contractName: string): ArtifactKind {
  const path = sourcePath.replaceAll("\\", "/").replace(/^(\.\/)+/, "");
  const fileName = path.slice(path.lastIndexOf("/") + 1);
  const testOnly =
    TEST_ONLY_DIRS.some((dir) => path.startsWith(dir)) ||
    fileName.includes("Mock") ||
    contractName.includes("Mock") ||
    fileName.endsWith(".t.sol");
  return testOnly ? "test_only" : "deployable";
}

/**
 * Node's native hash, found at run time (`process.getBuiltinModule`, Node 22.3+) instead of by an
 * `import`, so a browser bundle never sees a `node:` specifier and falls back to the portable one.
 */
const nodeCreateHash:
  | ((algorithm: "sha256") => {
      update(data: Uint8Array): { digest(encoding: "hex"): string };
    })
  | null = (() => {
  const getBuiltinModule = (
    globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } }
  ).process?.getBuiltinModule;
  const crypto = getBuiltinModule?.("node:crypto") as
    { createHash?: typeof nodeCreateHash } | undefined;
  return typeof crypto?.createHash === "function" ? crypto.createHash : null;
})();

/**
 * SHA-256 of the exact stored artifact bytes, lowercase hex, 64 characters, no `0x`
 * (ADR-026 rule 6.1, C-036). M1 calls it when it stores a file; M1 and the signer call it again on
 * the stored bytes before they are used (ADR-017 rule 3.3). Both paths give the same result.
 */
export function sha256OfStoredBytes(bytes: Uint8Array): Sha256Hex {
  return (
    nodeCreateHash ? nodeCreateHash("sha256").update(bytes).digest("hex") : sha256Portable(bytes)
  ) as Sha256Hex;
}

const CSV_FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r", "\n", "＝", "＋", "－", "＠"];

/**
 * One shared CSV cell escape (ADR-021 rule 5.1, IMP-S-044): every field is quoted, embedded
 * quotes are doubled, and a cell starting with `=`, `+`, `-`, `@`, tab, CR, LF or their full-width
 * forms is prefixed with `'` so a spreadsheet never runs it as a formula (CSV injection).
 */
export function toCsvCell(value: string): string {
  const safe = CSV_FORMULA_PREFIXES.some((prefix) => value.startsWith(prefix))
    ? `'${value}`
    : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
