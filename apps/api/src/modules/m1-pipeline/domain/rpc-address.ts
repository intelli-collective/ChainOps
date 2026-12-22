// Which addresses an outbound RPC call may reach (ADR-021 r6.2). Pure rules; no network.
import { isIP } from "node:net";

function isBlockedIpv4Octets(a: number, b: number): boolean {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function parseIpv6Groups(raw: string): number[] | undefined {
  const addr = raw.split("%")[0]?.toLowerCase() ?? "";
  let head = addr;
  let embeddedV4: [number, number, number, number] | undefined;
  const lastColon = addr.lastIndexOf(":");
  const tail = lastColon >= 0 ? addr.slice(lastColon + 1) : "";
  if (tail.includes(".")) {
    const octets = tail.split(".").map(Number);
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return undefined;
    }
    embeddedV4 = [octets[0]!, octets[1]!, octets[2]!, octets[3]!];
    head = addr.slice(0, lastColon + 1) + "0:0";
  }
  const halves = head.split("::");
  if (halves.length > 2) return undefined;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && missing !== 0) return undefined;
  if (halves.length === 2 && missing < 1) return undefined;
  const parts = [...left, ...Array<string>(missing).fill("0"), ...right];
  const groups = parts.map((p) => Number.parseInt(p, 16));
  if (groups.some((g) => Number.isNaN(g) || g < 0 || g > 0xffff)) return undefined;
  if (embeddedV4) {
    groups[6] = (embeddedV4[0] << 8) | embeddedV4[1];
    groups[7] = (embeddedV4[2] << 8) | embeddedV4[3];
  }
  return groups;
}

export function isBlockedIp(rawIp: string): boolean {
  const host =
    rawIp
      .replace(/^\[|\]$/g, "")
      .split("%")[0]
      ?.toLowerCase() ?? "";
  const version = isIP(host);
  if (version === 4) {
    const [a, b] = host.split(".").map(Number);
    return a !== undefined && b !== undefined && isBlockedIpv4Octets(a, b);
  }
  if (version === 6) {
    const g = parseIpv6Groups(host);
    if (!g) return true;
    const isAllZeroPrefix = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0;
    // ::/128 and ::1/128
    if (isAllZeroPrefix && g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
    // IPv4-mapped (::ffff:0:0/96), IPv4-compatible (::/96), NAT64 (64:ff9b::/96)
    const isV4Embedded =
      (isAllZeroPrefix && (g[5] === 0xffff || g[5] === 0)) ||
      (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0);
    if (isV4Embedded) {
      return isBlockedIpv4Octets((g[6]! >> 8) & 0xff, g[6]! & 0xff);
    }
    if ((g[0]! & 0xfe00) === 0xfc00) return true; // ULA fc00::/7
    if ((g[0]! & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
    if ((g[0]! & 0xff00) === 0xff00) return true; // multicast ff00::/8
    return false;
  }
  return false;
}
