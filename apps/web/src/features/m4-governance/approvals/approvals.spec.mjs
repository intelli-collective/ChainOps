import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const testLink = new URL("./test-link.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    return specifier === "next/link"
      ? { url: testLink, shortCircuit: true }
      : nextResolve(specifier, context);
  },
});
const { ApprovalsView } = await import("./approvals-screen.tsx");
import { ApiResponseError } from "#api/response-error";

const props = {
  orgSlug: "chainops-team",
  projectId: "project",
  filter: "all",
  changeFilter() {},
  retry() {},
};
const row = {
  runId: "example-run",
  runNumber: 128,
  branch: "main",
  commitSha: "abcdef0123",
  startedBy: "Developer",
  status: "approved",
  source: "system",
  policyDecision: "allowed",
  policyVersion: 1,
  policyReasons: [],
  decidedAt: "2026-12-14T04:00:00Z",
  decidedBy: null,
  note: "<unsafe markup>",
};
const view = (overrides) =>
  renderToStaticMarkup(createElement(ApprovalsView, { ...props, ...overrides }));

test("[#221] renders the six Approvals columns and accessible status options and evidence navigation", () => {
  const markup = view({ data: { items: [row], nextCursor: null } });
  for (const label of ["Pipeline run", "Status", "Decided by", "Decided at", "Note", "Action"]) {
    assert.match(markup, new RegExp(`>${label}</`));
  }
  assert.match(markup, /Auto-approved — Local only/);
  assert.match(markup, /for="approval-filter"/);
  assert.match(markup, /href="\/orgs\/chainops-team\/projects\/project\/build\/runs\/128"/);
  assert.match(markup, /&lt;unsafe markup&gt;/);
  assert.doesNotMatch(markup, /<button[^>]*>Approve|<button[^>]*>Reject/);
});

test("[F-06] distinguishes loading, empty, unavailable and inaccessible data", () => {
  assert.match(view(), /Loading approvals/);
  assert.match(view({ data: { items: [], nextCursor: null } }), /No approvals found/);
  assert.match(view({ error: new Error("network error") }), /Approvals could not be loaded/);
  const forbidden = view({
    data: { items: [row] },
    error: new ApiResponseError(undefined, new globalThis.Response(null, { status: 404 })),
  });
  assert.match(forbidden, /Approvals are unavailable/);
  assert.doesNotMatch(forbidden, /Run #128/);
});
