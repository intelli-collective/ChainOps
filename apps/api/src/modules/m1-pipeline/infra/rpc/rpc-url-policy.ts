// DNS resolution and the RPC URL rules (ADR-021 r6).
import type { Network } from "@chainops/contracts";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { UnavailableError } from "../../../../platform/errors/platform.error.js";
import { isBlockedIp } from "../../domain/rpc-address.js";

export type DnsLookup = (hostname: string) => Promise<ReadonlyArray<{ readonly address: string }>>;

export const DNS_LOOKUP: unique symbol = Symbol.for("chainops.m1.DNS_LOOKUP");

export const systemDnsLookup: DnsLookup = (hostname) => lookup(hostname, { all: true });

/**
 * `local` is the fixed Local Hardhat address (r6.4); `private` is a self-hosted LAN node (r6.5);
 * `public` is every other Sepolia URL.
 */
export type RpcAddressPolicy = "local" | "private" | "public";

export function rpcPolicyFor(network: Network, allowPrivateRpc: boolean): RpcAddressPolicy {
  if (network === "local_hardhat") return "local";
  return allowPrivateRpc ? "private" : "public";
}

/** Host names and IP literals refused before any lookup. */
export function isBlockedHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  return isIP(host) !== 0 && isBlockedIp(host);
}

export async function isAllowedSepoliaRpcUrl(
  rawUrl: string,
  allowPrivateRpc: boolean,
  dnsLookup: DnsLookup,
): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (allowPrivateRpc) return true;

  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return false;
  }
  if (isIP(host) !== 0) {
    return !isBlockedIp(host);
  }
  let records: ReadonlyArray<{ readonly address: string }>;
  try {
    records = await dnsLookup(host);
  } catch {
    throw new UnavailableError("rpc", { code: "M1_RPC_UNREACHABLE" });
  }
  if (records.length === 0) return false;
  return records.every((record) => !isBlockedIp(record.address));
}
