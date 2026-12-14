// Schema for the JSON a run produces (ADR-021 rule 3.1): known ABI item types only, names that match
// `^[A-Za-z_$][A-Za-z0-9_$]{0,63}$`, at most 500 entries, nesting depth at most 8, hex-only
// bytecode. Everything read from a run is untrusted, so unknown keys are dropped, not passed on.
import type { Hex, m1 } from "@chainops/contracts";
import { z } from "zod";

export const MAX_ABI_ENTRIES = 500;
export const MAX_ABI_DEPTH = 8;

const identifier = z.string().regex(/^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/);
// Solidity types: `address`, `uint256[]`, `tuple[2]`, `bytes32`, …
const solidityType = z.string().regex(/^[a-z][a-z0-9]{0,31}(\[[0-9]{0,10}\])*$/);

interface AbiParameterInput {
  name: string;
  type: string;
  indexed?: boolean | undefined;
  components?: AbiParameterInput[] | undefined;
}

const abiParameter: z.ZodType<AbiParameterInput> = z.lazy(() =>
  z.object({
    // Unnamed parameters have an empty name.
    name: z.union([z.literal(""), identifier]),
    type: solidityType,
    indexed: z.boolean().optional(),
    components: z.array(abiParameter).optional(),
  }),
);

const abiItem = z.object({
  type: z.enum(["function", "constructor", "event", "error", "fallback", "receive"]),
  name: identifier.optional(),
  inputs: z.array(abiParameter).optional(),
  outputs: z.array(abiParameter).optional(),
  stateMutability: z.enum(["pure", "view", "nonpayable", "payable"]).optional(),
  anonymous: z.boolean().optional(),
});

function depthOf(parameters: ReadonlyArray<AbiParameterInput> | undefined): number {
  if (!parameters) return 0;
  return parameters.reduce((deepest, p) => Math.max(deepest, 1 + depthOf(p.components)), 0);
}

export const abiSchema = z
  .array(abiItem)
  .max(MAX_ABI_ENTRIES)
  .refine(
    (items) =>
      items.every((item) => Math.max(depthOf(item.inputs), depthOf(item.outputs)) <= MAX_ABI_DEPTH),
    { message: "ABI is nested too deeply." },
  );

export const hexBytes = z.string().regex(/^0x([0-9a-fA-F]{2})*$/);

/** The parts of a Hardhat 2 or 3 artifact file ChainOps reads. */
export const hardhatArtifactSchema = z.object({
  contractName: identifier,
  sourceName: z.string().min(1).max(512),
  abi: abiSchema,
  bytecode: hexBytes,
  // Hardhat 3 names its build-info file here. A file name only, so it cannot leave the folder.
  buildInfoId: z
    .string()
    .regex(/^[A-Za-z0-9._+-]{1,128}$/)
    .optional(),
});

/** `artifacts/<source>/<Name>.dbg.json` → relative path of the build-info file. */
export const hardhatDebugSchema = z.object({ buildInfo: z.string().min(1).max(512) });

/** The parts of a Hardhat build-info file ChainOps reads. */
export const buildInfoSchema = z.object({
  solcVersion: z.string().regex(/^[0-9A-Za-z.+-]{1,64}$/),
  input: z.object({ settings: z.record(z.string(), z.unknown()) }),
});

const sizedArtifactSchema = z.object({
  bytecode: hexBytes,
  // ASSUMPTION: Hardhat writes `deployedBytecode`. A file without it shows no deployed size.
  deployedBytecode: hexBytes.optional(),
});

/** Bytes of creation and deployed code in a stored artifact file, or null if it can't be read. */
export function bytecodeSizes(
  bytes: Uint8Array,
): { creation: number; deployed: number | null } | null {
  try {
    const json: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    const parsed = sizedArtifactSchema.parse(json);
    const size = (hex: string) => (hex.length - 2) / 2;
    return {
      creation: size(parsed.bytecode),
      deployed: parsed.deployedBytecode === undefined ? null : size(parsed.deployedBytecode),
    };
  } catch {
    return null;
  }
}

/** Parses the exact stored bytes of one artifact file. Throws a ZodError or SyntaxError. */
export function parseStoredArtifact(bytes: Uint8Array): {
  abi: m1.AbiItem[];
  creationBytecode: Hex;
} {
  const json: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  const parsed = hardhatArtifactSchema.parse(json);
  return { abi: parsed.abi, creationBytecode: parsed.bytecode.toLowerCase() as Hex };
}
