// Hardhat artifact files for tests (layouts in domain/artifact-extraction.ts): Hardhat 2 has a
// `.dbg.json` that points at the build-info; Hardhat 3 names it with `buildInfoId`.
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

/** The files Hardhat 3.24 wrote for a compile of the sample repository. */
export function hardhat3ArtifactEntries(contracts: ReadonlyArray<FixtureContract>): TarEntry[] {
  const id = `solc-0_8_31-${BUILD_INFO}`;
  const entries: TarEntry[] = [
    { path: "artifacts/", type: "5" },
    { path: "artifacts/artifacts.d.ts", content: "export {};" },
  ];
  for (const contract of contracts) {
    entries.push({
      path: `artifacts/${contract.sourceName}/${contract.contractName}.json`,
      content: JSON.stringify({
        _format: "hh3-artifact-1",
        contractName: contract.contractName,
        sourceName: contract.sourceName,
        inputSourceName: `project/${contract.sourceName}`,
        buildInfoId: id,
        abi: contract.abi ?? escrowAbi,
        bytecode: contract.bytecode ?? "0x6080604052348015600f57600080fd5b50",
        deployedBytecode: "0x6080",
        linkReferences: {},
        deployedLinkReferences: {},
        immutableReferences: {},
      }),
    });
  }
  entries.push(
    {
      path: `artifacts/build-info/${id}.json`,
      content: JSON.stringify({
        _format: "hh3-sol-build-info-1",
        id,
        solcVersion: "0.8.31",
        input: { language: "Solidity", settings: { optimizer: { enabled: true, runs: 200 } } },
      }),
    },
    {
      path: `artifacts/build-info/${id}.output.json`,
      content: JSON.stringify({ _format: "hh3-sol-build-info-output-1", id, output: {} }),
    },
  );
  return entries;
}
