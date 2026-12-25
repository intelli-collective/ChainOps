/** Alchemy Free accepts at most 10 blocks per Sepolia eth_getLogs request. */
export function logRangeEnd(from: bigint, target: bigint, chainId: bigint): bigint {
  const maxBlocks = chainId === 11155111n ? 10n : 500n;
  const limit = from + maxBlocks - 1n;
  return target < limit ? target : limit;
}
