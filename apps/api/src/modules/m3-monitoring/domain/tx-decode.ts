import type { m1 } from "@chainops/contracts";
import { toFunctionSelector, type Abi, type AbiFunction } from "viem";

/** ADR-023 r6.4: best-effort function decode. Unmatched or too-short input is left null. */
export function decodeFunctionCall(
  abi: readonly m1.AbiItem[],
  input: string,
): { functionSelector: string | null; functionName: string | null } {
  if (input.length < 10) return { functionSelector: null, functionName: null };
  const selector = input.slice(0, 10).toLowerCase();
  try {
    const match = (abi as Abi).find(
      (item): item is AbiFunction =>
        item.type === "function" && toFunctionSelector(item).toLowerCase() === selector,
    );
    return { functionSelector: selector, functionName: match?.name ?? null };
  } catch {
    return { functionSelector: selector, functionName: null };
  }
}
