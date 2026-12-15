import type { m1 } from "@chainops/contracts";

function canonicalParameter(parameter: m1.AbiParameter): string {
  if (parameter.type.startsWith("tuple")) {
    return `(${(parameter.components ?? []).map(canonicalParameter).join(",")})${parameter.type.slice(5)}`;
  }
  // Solidity ABI aliases have canonical selector types; array suffixes are preserved.
  return parameter.type.replace(/^uint(?=$|\[)/, "uint256").replace(/^int(?=$|\[)/, "int256");
}

/** Full signatures distinguish overloaded events. Anonymous logs cannot be selected by topic. */
export function alertRuleEvents(abi: readonly m1.AbiItem[]): string[] {
  return [
    ...new Set(
      abi
        .filter((item) => item.type === "event" && item.name && !item.anonymous)
        .map((item) => `${item.name}(${(item.inputs ?? []).map(canonicalParameter).join(",")})`),
    ),
  ].sort();
}
