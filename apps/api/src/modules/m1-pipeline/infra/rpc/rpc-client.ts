// A viem client on the safe transport, and the one mapping from RPC failures to M1 codes.
import { type Chain, createPublicClient, http, type PublicClient } from "viem";
import { UnavailableError } from "../../../../platform/errors/platform.error.js";
import { createSafeRpcFetch, type SafeRpcFetchOptions } from "./safe-rpc-fetch.js";

export function createSafePublicClient(
  rpcUrl: string,
  options: SafeRpcFetchOptions,
  chain?: Chain,
): PublicClient {
  return createPublicClient({
    chain,
    transport: http(rpcUrl, {
      timeout: options.timeoutMs,
      retryCount: 0,
      fetchFn: createSafeRpcFetch(options),
    }),
  });
}

/** viem wraps errors several layers deep, so the whole cause chain is read. */
function causeChain(error: unknown): ReadonlyArray<{ readonly name?: string }> {
  const chain: object[] = [];
  let current = error;
  while (typeof current === "object" && current !== null && !chain.includes(current)) {
    chain.push(current);
    current = (current as { cause?: unknown }).cause;
  }
  return chain;
}

/**
 * The transport already names every network and status failure. What is left is viem's own
 * timeout, or an answer that could not be used.
 */
export function mapRpcError(error: unknown): UnavailableError {
  const chain = causeChain(error);
  const own = chain.find((e): e is UnavailableError => e instanceof UnavailableError);
  if (own) return own;
  const timedOut = chain.some((e) => e.name === "TimeoutError");
  return new UnavailableError("rpc", { code: timedOut ? "M1_RPC_TIMEOUT" : "M1_RPC_ERROR" });
}

export async function callRpc<T>(op: () => Promise<T>): Promise<T> {
  try {
    return await op();
  } catch (error) {
    throw mapRpcError(error);
  }
}
