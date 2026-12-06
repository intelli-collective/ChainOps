import { weiString } from "@chainops/contracts";

const decimals = 18;
const weiPerEth = 10n ** BigInt(decimals);
const maxWei = 2n ** 256n - 1n;

function parseWei(value: bigint | string): bigint | null {
  if (typeof value === "bigint") return value >= 0n && value <= maxWei ? value : null;
  if (typeof value !== "string" || value.length > 78) return null;
  const parsed = weiString.safeParse(value);
  return parsed.success ? BigInt(parsed.data) : null;
}

export function formatWei(value: bigint | string): string | null {
  const wei = parseWei(value);
  return wei === null ? null : `${wei} wei`;
}

export function formatEth(value: bigint | string, precision = decimals): string | null {
  const wei = parseWei(value);
  if (wei === null || !Number.isInteger(precision) || precision < 0 || precision > decimals)
    return null;

  const step = 10n ** BigInt(decimals - precision);
  const rounded = ((wei + step / 2n) / step) * step;
  if (wei > 0n && rounded === 0n) {
    const minimum = precision === 0 ? "1" : `0.${"0".repeat(precision - 1)}1`;
    return `<${minimum} ETH`;
  }

  const whole = rounded / weiPerEth;
  const fraction = (rounded % weiPerEth).toString().padStart(decimals, "0").replace(/0+$/, "");
  const amount = fraction ? `${whole}.${fraction}` : whole.toString();
  return `${rounded === wei ? "" : "≈"}${amount} ETH`;
}
