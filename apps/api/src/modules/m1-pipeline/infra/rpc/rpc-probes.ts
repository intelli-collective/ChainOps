// The reads that check an RPC URL before and after it is saved (save and "Test connection").
import { Inject, Injectable, Optional } from "@nestjs/common";
import { UnavailableError } from "../../../../platform/errors/platform.error.js";
import { callRpc, createSafePublicClient } from "./rpc-client.js";
import {
  DNS_LOOKUP,
  type DnsLookup,
  type RpcAddressPolicy,
  systemDnsLookup,
} from "./rpc-url-policy.js";
import { RPC_TIMEOUT_MS } from "./safe-rpc-fetch.js";

/** `policy` defaults to `public`, the strictest, so a caller that forgets it fails closed. */
export interface ChainIdProbe {
  readChainId(rpcUrl: string, timeoutMs?: number, policy?: RpcAddressPolicy): Promise<bigint>;
}

export const CHAIN_ID_PROBE: unique symbol = Symbol.for("chainops.m1.CHAIN_ID_PROBE");

/** Extra reads for "Test connection" (LATER-M1-013). Separate from the chain probe so fakes stay small. */
export interface RpcInspector {
  readBlockNumber(rpcUrl: string, timeoutMs: number, policy?: RpcAddressPolicy): Promise<bigint>;
  readBalance(
    rpcUrl: string,
    address: string,
    timeoutMs: number,
    policy?: RpcAddressPolicy,
  ): Promise<bigint>;
}

export const RPC_INSPECTOR: unique symbol = Symbol.for("chainops.m1.RPC_INSPECTOR");

async function readQuantity(
  rpcUrl: string,
  method: "eth_chainId" | "eth_blockNumber" | "eth_getBalance",
  params: ReadonlyArray<string>,
  timeoutMs: number,
  policy: RpcAddressPolicy,
  dnsLookup: DnsLookup,
): Promise<bigint> {
  const client = createSafePublicClient(rpcUrl, { policy, timeoutMs, dnsLookup });
  return callRpc(async () => {
    const result: unknown = await client.request({ method, params } as never);
    if (typeof result !== "string" || !/^0x[0-9a-f]+$/i.test(result)) {
      throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
    }
    return BigInt(result);
  });
}

@Injectable()
export class FetchChainIdProbe implements ChainIdProbe {
  constructor(
    @Optional() @Inject(DNS_LOOKUP) private readonly dnsLookup: DnsLookup = systemDnsLookup,
  ) {}

  readChainId(
    rpcUrl: string,
    timeoutMs: number = RPC_TIMEOUT_MS,
    policy: RpcAddressPolicy = "public",
  ): Promise<bigint> {
    return readQuantity(rpcUrl, "eth_chainId", [], timeoutMs, policy, this.dnsLookup);
  }
}

@Injectable()
export class FetchRpcInspector implements RpcInspector {
  constructor(
    @Optional() @Inject(DNS_LOOKUP) private readonly dnsLookup: DnsLookup = systemDnsLookup,
  ) {}

  readBlockNumber(
    rpcUrl: string,
    timeoutMs: number,
    policy: RpcAddressPolicy = "public",
  ): Promise<bigint> {
    return readQuantity(rpcUrl, "eth_blockNumber", [], timeoutMs, policy, this.dnsLookup);
  }

  readBalance(
    rpcUrl: string,
    address: string,
    timeoutMs: number,
    policy: RpcAddressPolicy = "public",
  ): Promise<bigint> {
    const params = [address, "latest"];
    return readQuantity(rpcUrl, "eth_getBalance", params, timeoutMs, policy, this.dnsLookup);
  }
}
