import type { BlockHash } from "@chainops/contracts";

/** ADR-023 r5.2: how far back a mismatched checkpoint is reconciled. */
export const REORG_MAX_DEPTH = 64n;

/**
 * Finds the last block that still matches the chain and the stored event blocks after it.
 * A block hash commits to all earlier blocks, so the newest stored block whose hash still
 * matches proves every block up to it is unchanged. Without such a block inside the
 * window, the whole window is reconciled.
 */
export function findReorgAnchor(input: {
  checkpoint: bigint;
  /** Lowest block that may be indexed, minus one (startBlock - 1). */
  floor: bigint;
  /** Stored event block hashes inside the window. */
  stored: ReadonlyMap<bigint, BlockHash>;
  /** Current chain hashes for the stored blocks. */
  chain: ReadonlyMap<bigint, BlockHash | null>;
}): { anchor: bigint; invalidBlocks: bigint[] } {
  const lowest = input.checkpoint - REORG_MAX_DEPTH;
  const windowFloor = lowest > input.floor ? lowest : input.floor;
  const blocks = [...input.stored.keys()]
    .filter((block) => block > windowFloor && block <= input.checkpoint)
    .sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));
  let anchor = windowFloor;
  for (const block of blocks)
    if (block < input.checkpoint && input.chain.get(block) === input.stored.get(block)) {
      anchor = block;
      break;
    }
  const invalidBlocks = blocks
    .filter((block) => block > anchor && input.chain.get(block) !== input.stored.get(block))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { anchor, invalidBlocks };
}
