import { createElement } from "react";
const { Response } = globalThis;
export default function Link({ href, children, ...rest }) {
  return createElement("a", { href, ...rest }, children);
}
export function Image({ src, alt, width, height }) {
  return createElement("img", { src, alt, width, height });
}
export const pushed = [];
export const useRouter = () => ({ push: (path) => pushed.push(path), refresh: () => {} });
export const calls = [];
let handler;
export function respondWith(next) {
  calls.length = 0;
  pushed.length = 0;
  handler = next;
}
function call(method, path, init) {
  calls.push({ method, path, init });
  return handler(path, { ...init, method }, method);
}
export const api = {
  GET: async (path, init) => call("GET", path, init),
  PATCH: async (path, init) => call("PATCH", path, init),
  PUT: async (path, init) => call("PUT", path, init),
  POST: async (path, init) => call("POST", path, init),
  DELETE: async (path, init) => call("DELETE", path, init),
};
export function reply(status, data) {
  const response =
    data === undefined ? new Response(null, { status }) : Response.json(data, { status });
  return status < 400 ? { data, response } : { error: data, response };
}
export function watcher(overrides = {}) {
  return {
    id: "019ae000-0000-7000-8000-000000000b01",
    registryEntryId: "019ae000-0000-7000-8000-000000000a01",
    environmentId: "019ae000-0000-7000-8000-000000110001",
    contractAddress: `0x${"11".repeat(20)}`,
    contractName: "Escrow",
    eventCount: 1,
    chainId: "31337",
    state: "active",
    pauseReason: null,
    startBlock: "10",
    lastIndexedBlock: "9007199254740993",
    confirmations: 1,
    pollIntervalMs: 2000,
    lastErrorCode: null,
    updatedAt: "2026-12-14T10:00:00.000Z",
    checkpointSavedAt: "2026-12-14T10:00:00.000Z",
    subscriptions: [{ signature: "Released(uint256)", enabled: true }],
    abiSource: {
      contractName: "Escrow",
      sourcePath: "contracts/Escrow.sol",
      sourceRevision: "a3f9c2e",
      pipelineEvidenceRunNumber: 128,
    },
    canManage: false,
    ...overrides,
  };
}
