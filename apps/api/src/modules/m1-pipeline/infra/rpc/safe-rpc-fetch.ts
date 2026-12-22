// The one outbound transport for RPC calls (ADR-021 r6.1). The address is checked inside the
// socket's own DNS lookup, so the connection can only go to an address that passed.
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { UnavailableError } from "../../../../platform/errors/platform.error.js";
import { isBlockedIp } from "../../domain/rpc-address.js";
import { type DnsLookup, isBlockedHost, type RpcAddressPolicy } from "./rpc-url-policy.js";

export const RPC_TIMEOUT_MS = 10_000;
const MAX_RPC_RESPONSE_BYTES = 1024 * 1024; // 1 MiB (ADR-021 r6.3)

export interface SafeRpcFetchOptions {
  readonly policy: RpcAddressPolicy;
  readonly dnsLookup: DnsLookup;
  readonly timeoutMs: number;
}

type RpcFailure = "M1_RPC_ERROR" | "M1_RPC_RATE_LIMITED" | "M1_RPC_TIMEOUT" | "M1_RPC_UNREACHABLE";

const failure = (code: RpcFailure) => new UnavailableError("rpc", { code });

/** A socket lookup that hands back only addresses the policy allows; one bad record refuses all. */
function checkedLookup({ policy, dnsLookup }: SafeRpcFetchOptions): LookupFunction {
  return (hostname, options, callback) => {
    const done = callback as (
      error: Error | null,
      address?: string | { address: string; family: number }[],
      family?: number,
    ) => void;
    dnsLookup(hostname).then(
      (records) => {
        const refused = policy === "public" && records.some((r) => isBlockedIp(r.address));
        const [first] = records;
        if (!first || refused) return done(failure("M1_RPC_UNREACHABLE"));
        if (options.all) {
          return done(
            null,
            records.map((r) => ({ address: r.address, family: isIP(r.address) })),
          );
        }
        done(null, first.address, isIP(first.address));
      },
      () => done(failure("M1_RPC_UNREACHABLE")),
    );
  };
}

function readLimited(response: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const tooLarge = () => {
      response.destroy();
      reject(failure("M1_RPC_ERROR"));
    };
    if (Number(response.headers["content-length"] ?? 0) > MAX_RPC_RESPONSE_BYTES) {
      return tooLarge();
    }
    const chunks: Buffer[] = [];
    let total = 0;
    response.on("data", (chunk: Buffer) => {
      total += chunk.byteLength;
      if (total > MAX_RPC_RESPONSE_BYTES) return tooLarge();
      chunks.push(chunk);
    });
    response.on("end", () => resolve(Buffer.concat(chunks)));
    response.on("error", reject);
  });
}

function isRpcError(body: Buffer): boolean {
  try {
    const parsed = JSON.parse(body.toString("utf8")) as { error?: { code?: unknown } } | null;
    return typeof parsed?.error?.code === "number";
  } catch {
    return false;
  }
}

function toResponse(incoming: IncomingMessage, body: Buffer): Response {
  const status = incoming.statusCode ?? 200;
  const headers = { "content-type": incoming.headers["content-type"] ?? "application/json" };
  return new Response(status === 204 || status === 205 ? null : new Uint8Array(body), {
    status,
    headers,
  });
}

/**
 * A `fetch` for RPC endpoints: policy-checked address, no redirects, no connection reuse, one
 * deadline for lookup, connection and body, a capped response, and success statuses only. It throws
 * only `UnavailableError`, so a URL (which may hold an API key) never travels in an error.
 */
export function createSafeRpcFetch(options: SafeRpcFetchOptions) {
  return async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    let request: Request;
    try {
      request = new Request(input, init);
    } catch {
      // The raw error quotes the whole URL.
      throw failure("M1_RPC_UNREACHABLE");
    }
    const url = new URL(request.url);
    // An IP literal never reaches the socket lookup, so it is checked here.
    if (
      options.policy !== "local" &&
      (url.protocol !== "https:" || (options.policy === "public" && isBlockedHost(url.hostname)))
    ) {
      throw failure("M1_RPC_UNREACHABLE");
    }
    const body = Buffer.from(await request.arrayBuffer());
    const deadline = AbortSignal.timeout(options.timeoutMs);
    const signal = AbortSignal.any([request.signal, deadline]);
    const send = url.protocol === "https:" ? httpsRequest : httpRequest;

    try {
      return await new Promise<Response>((resolve, reject) => {
        const outgoing = send(
          url,
          {
            method: request.method,
            headers: {
              // node:https sends none, and some RPC gateways refuse a request without one.
              "user-agent": "chainops",
              // Nothing here decompresses, so ask for a plain body.
              "accept-encoding": "identity",
              ...Object.fromEntries(request.headers),
              "content-length": body.length,
            },
            lookup: checkedLookup(options),
            agent: false,
            signal,
          },
          (incoming) => {
            const status = incoming.statusCode ?? 0;
            // Redirects and rate limits end here without reading the body.
            if (status === 429 || (status >= 300 && status < 400)) {
              incoming.destroy();
              const code = status === 429 ? "M1_RPC_RATE_LIMITED" : "M1_RPC_UNREACHABLE";
              return reject(failure(code));
            }
            // Some nodes send a JSON-RPC error with 4xx or 5xx. That is an answer from the node
            // (M2 reads it as a failed estimate), not an unreachable endpoint.
            if (status < 200 || status >= 300) {
              readLimited(incoming).then(
                (data) => reject(failure(isRpcError(data) ? "M1_RPC_ERROR" : "M1_RPC_UNREACHABLE")),
                reject,
              );
              return;
            }
            readLimited(incoming).then((data) => resolve(toResponse(incoming, data)), reject);
          },
        );
        outgoing.on("error", reject);
        outgoing.end(body);
      });
    } catch (error) {
      if (signal.aborted) throw failure("M1_RPC_TIMEOUT");
      if (error instanceof UnavailableError) throw error;
      // The raw error is dropped on purpose: its text can name the host or path.
      throw failure("M1_RPC_UNREACHABLE");
    }
  };
}
