// HTTP/Next adapters for the real screen tests; never imported by product code.
import { createElement } from "react";
const { Response } = globalThis;
export default function Link({ href, children, ...rest }) {
  return createElement("a", { href, ...rest }, children);
}
export const calls = [];
export let handler;
export function respondWith(next) {
  calls.length = 0;
  handler = next;
}
export const api = {
  GET: async (path, init) => {
    calls.push({ path, init });
    if (!handler) throw new Error("No test response configured");
    return handler(path, init);
  },
  POST: async (path, init) => {
    calls.push({ path, init });
    if (!handler) throw new Error("No test response configured");
    return handler(path, init);
  },
};
export const reply = (status, body) => {
  const response = Response.json(body, { status });
  return status < 400 ? { data: body, response } : { error: body, response };
};
export const run = (changes = {}) => ({
  // Same fixed run #128 / ChainVault IDs as the shared M1 fixtures (TST-06).
  runId: "019ae000-0000-7000-8000-000000040128",
  projectId: "019ae000-0000-7000-8000-000000000301",
  runNumber: 128,
  status: "running",
  outcome: null,
  branch: "main",
  commitSha: "a".repeat(40),
  trigger: "push",
  triggeredByUserId: null,
  createdAt: "2026-12-12T10:00:00.000Z",
  finishedAt: null,
  durationMs: null,
  outcomeReason: null,
  stages: [
    {
      name: "build",
      position: 2,
      status: "running",
      startedAt: "2026-12-12T10:00:01.000Z",
      finishedAt: null,
      durationMs: null,
      isLogTruncated: false,
      summary: "Compiling contracts",
    },
  ],
  ...changes,
});
