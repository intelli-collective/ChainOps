// Hardhat 2 artifact files for tests (ASSUMPTION in domain/artifact-extraction.ts): artifact JSON,
// the `.dbg.json` that points at the build-info, and the build-info itself.
import { posix } from "node:path";
import { type TarEntry } from "./tar.js";

export interface FixtureContract {
  readonly sourceName: string;
  readonly contractName: string;
  /** `0x` makes it an interface or abstract contract: not stored (ADR-026 rule 6.3). */
  readonly bytecode?: string;
  readonly abi?: ReadonlyArray<object>;
}

export const SOLC_VERSION = "0.8.28";
const BUILD_INFO = "0123456789abcdef0123456789abcdef";

export const escrowAbi = [
  { type: "constructor", inputs: [{ name: "arbiter", type: "address", internalType: "address" }] },
  { type: "function", name: "release", inputs: [], outputs: [], stateMutability: "nonpayable" },
  {
    type: "event",
    name: "Released",
    inputs: [{ name: "amount", type: "uint256", indexed: false }],
  },
] as const;

export function hardhatArtifactEntries(contracts: ReadonlyArray<FixtureContract>): TarEntry[] {
  const entries: TarEntry[] = [{ path: "artifacts/", type: "5" }];
  for (const contract of contracts) {
    const base = `artifacts/${contract.sourceName}/${contract.contractName}`;
    entries.push(
      {
        path: `${base}.json`,
        content: JSON.stringify({
          _format: "hh-sol-artifact-1",
          contractName: contract.contractName,
          sourceName: contract.sourceName,
          abi: contract.abi ?? escrowAbi,
          bytecode: contract.bytecode ?? "0x6080604052348015600f57600080fd5b50",
          deployedBytecode: "0x6080",
          linkReferences: {},
        }),
      },
      {
        path: `${base}.dbg.json`,
        content: JSON.stringify({
          _format: "hh-sol-dbg-1",
          buildInfo: posix.relative(posix.dirname(base), `artifacts/build-info/${BUILD_INFO}.json`),
        }),
      },
    );
  }
  entries.push({
    path: `artifacts/build-info/${BUILD_INFO}.json`,
    content: JSON.stringify({
      _format: "hh-sol-build-info-1",
      solcVersion: SOLC_VERSION,
      input: { language: "Solidity", settings: { optimizer: { enabled: true, runs: 200 } } },
    }),
  });
  return entries;
}
