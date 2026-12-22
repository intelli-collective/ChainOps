import { createServer, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FetchChainIdProbe } from "./environments.service.js";

type Reply = (res: ServerResponse) => void;
const json =
  (status: number, body: string): Reply =>
  (res) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(body);
  };

let reply: Reply = json(200, "{}");
const server = createServer((_req, res) => reply(res));
let url = "";

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

const read = () => new FetchChainIdProbe().readChainId(url, 500);

describe("RPC error codes", () => {
  it("[AC-524-01] reads the chain ID", async () => {
    reply = json(200, '{"jsonrpc":"2.0","id":1,"result":"0x7a69"}');
    await expect(read()).resolves.toBe(31337n);
  });

  it.each<[string, Reply, string]>([
    ["a redirect", (res) => res.writeHead(302, { location: url }).end(), "M1_RPC_UNREACHABLE"],
    ["HTTP 429", json(429, "{}"), "M1_RPC_RATE_LIMITED"],
    ["HTTP 500", json(500, "oops"), "M1_RPC_UNREACHABLE"],
    ["a non-JSON body", json(200, "<html>"), "M1_RPC_ERROR"],
    [
      "a JSON-RPC error",
      json(200, '{"jsonrpc":"2.0","id":1,"error":{"code":-1,"message":"no"}}'),
      "M1_RPC_ERROR",
    ],
    ["a missing result", json(200, '{"jsonrpc":"2.0","id":1}'), "M1_RPC_ERROR"],
    ["an oversized body", json(200, "x".repeat(1024 * 1024 + 64)), "M1_RPC_ERROR"],
    ["no answer", () => undefined, "M1_RPC_TIMEOUT"],
  ])("[AC-524-01] maps %s", async (_name, next, code) => {
    reply = next;
    await expect(read()).rejects.toMatchObject({ code });
  });
});
