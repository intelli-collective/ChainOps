import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createSafeRpcFetch } from "./safe-rpc-fetch.js";
import { type DnsLookup, isAllowedSepoliaRpcUrl, type RpcAddressPolicy } from "./rpc-url-policy.js";

let hits = 0;
let server: Server;
let port = 0;

beforeAll(async () => {
  server = createServer((_req, res) => {
    hits += 1;
    res.end("{}");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
});
afterAll(() => server.close());

const answers =
  (...addresses: string[]): DnsLookup =>
  () =>
    Promise.resolve(addresses.map((address) => ({ address })));

const call = (url: string, policy: RpcAddressPolicy, dnsLookup: DnsLookup) =>
  createSafeRpcFetch({ policy, dnsLookup, timeoutMs: 500 })(url, { method: "POST", body: "{}" });

const UNREACHABLE = { code: "M1_RPC_UNREACHABLE" };

describe("safe RPC fetch (ADR-021 r6)", () => {
  it("[AC-524-02] connects to the address its own lookup returned", async () => {
    const dnsLookup = vi.fn(answers("127.0.0.1"));
    const response = await call(`http://rpc.example.invalid:${port}/`, "local", dnsLookup);
    expect(response.status).toBe(200);
    expect(dnsLookup).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a private address", ["127.0.0.1"]],
    ["a public and a private address", ["93.184.216.34", "10.0.0.1"]],
    ["an IPv4-mapped private address", ["::ffff:127.0.0.1"]],
    ["no address", []],
  ])("[AC-524-02] refuses a public host that resolves to %s", async (_name, addresses) => {
    hits = 0;
    const url = `https://rpc.example.invalid:${port}/`;
    await expect(call(url, "public", answers(...addresses))).rejects.toMatchObject(UNREACHABLE);
    expect(hits).toBe(0);
  });

  it.each(["https://127.0.0.1/", "https://[::1]/", "https://localhost/", "http://example.com/"])(
    "[AC-524-02] refuses %s before any lookup",
    async (url) => {
      const dnsLookup = vi.fn(answers("93.184.216.34"));
      await expect(call(url, "public", dnsLookup)).rejects.toMatchObject(UNREACHABLE);
      expect(dnsLookup).not.toHaveBeenCalled();
    },
  );

  it.each([
    [400, '{"jsonrpc":"2.0","id":1,"error":{"code":-32000,"message":"reverted"}}', "M1_RPC_ERROR"],
    [500, '{"jsonrpc":"2.0","id":1,"error":{"code":-32603,"message":"internal"}}', "M1_RPC_ERROR"],
    [403, '{"message":"no"}', "M1_RPC_UNREACHABLE"],
    [503, "down", "M1_RPC_UNREACHABLE"],
  ])("[AC-524-07] maps HTTP %i with body %s", async (status, body, code) => {
    const failing = createServer((_req, res) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(body);
    });
    await new Promise<void>((resolve) => failing.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${(failing.address() as AddressInfo).port}/`;
    await expect(call(url, "local", answers())).rejects.toMatchObject({ code });
    failing.close();
  });

  it("[AC-524-02] keeps the URL out of the error", async () => {
    const url = "https://127.0.0.1/v3/<SEPOLIA_RPC_KEY>";
    const error = await call(url, "private", answers()).catch((e: unknown) => e);
    expect(error).toMatchObject(UNREACHABLE);
    expect(JSON.stringify(error) + String(error)).not.toContain("SEPOLIA_RPC_KEY");
  });

  it("[AC-524-02] keeps credentials in a URL out of the error", async () => {
    const url = "https://user:<SEPOLIA_RPC_KEY>@rpc.example.invalid/";
    const error = await call(url, "public", answers()).catch((e: unknown) => e);
    expect(error).toMatchObject(UNREACHABLE);
    expect(JSON.stringify(error) + String(error)).not.toContain("SEPOLIA_RPC_KEY");
  });

  it("[AC-524-07] asks for an uncompressed body", async () => {
    let encoding: string | undefined;
    const echo = createServer((req, res) => {
      encoding = req.headers["accept-encoding"];
      res.end("{}");
    });
    await new Promise<void>((resolve) => echo.listen(0, "127.0.0.1", resolve));
    await call(`http://127.0.0.1:${(echo.address() as AddressInfo).port}/`, "local", answers());
    expect(encoding).toBe("identity");
    echo.close();
  });

  it("[AC-524-03] a name that changes from public to private after the check is not reached", async () => {
    hits = 0;
    const url = `https://rpc.example.invalid:${port}/`;
    const rebinding = vi
      .fn<DnsLookup>()
      .mockResolvedValueOnce([{ address: "93.184.216.34" }])
      .mockResolvedValue([{ address: "127.0.0.1" }]);
    await expect(isAllowedSepoliaRpcUrl(url, false, rebinding)).resolves.toBe(true);
    await expect(call(url, "public", rebinding)).rejects.toMatchObject(UNREACHABLE);
    expect(hits).toBe(0);
  });
});
