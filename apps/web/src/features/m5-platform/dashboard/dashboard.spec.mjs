// Tests for the project dashboard (#294 / P-50). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link" || specifier === "next/navigation") {
      return { url: stubs, shortCircuit: true };
    }
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* try the next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { DashboardView } = await import("#m5/dashboard");
const { UnreadableDashboardError, parseDashboard, runCounts } = await import("./dashboard.ts");
const { ApiResponseError } = await import("#api/response-error");

const PM = "0190f000-0000-7000-8000-0000000000a1";
const RUN_ID = "0190f000-0000-7000-8000-0000000000e1";

const run = (runNumber, over = {}) => ({
  runId: `0190f000-0000-7000-8000-0000000001${String(runNumber).padStart(2, "0")}`,
  projectId: "p1",
  runNumber,
  status: "finished",
  outcome: "passed",
  branch: "main",
  commitSha: `${String(runNumber).padStart(7, "0")}aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`,
  trigger: "push",
  triggeredByUserId: null,
  createdAt: "2026-10-27T10:00:00.000Z",
  finishedAt: "2026-10-27T10:05:00.000Z",
  durationMs: 300000,
  ...over,
});
const source = {
  repositoryId: "r1",
  repoFullName: "chainops-team/chainvault",
  defaultBranch: "main",
  releaseBranch: "main",
  status: "connected",
  lastError: null,
  installationStatus: "connected",
};
const event = (over = {}) => ({
  id: "0190f000-0000-7000-8000-000000000001",
  occurredAt: "2026-10-27T14:32:01.000Z",
  actor: { kind: "user", userId: PM, displayName: "Priya Perera" },
  action: "m4.run.approved",
  resource: { type: "run", id: RUN_ID },
  correlationId: "c0",
  ...over,
});
const ok = (data) => ({ status: "ok", data });
const unavailable = (code = "PLATFORM_INTERNAL_ERROR") => ({
  status: "unavailable",
  code,
  correlationId: "corr-123",
});
const body = (over = {}) => ({
  projectId: "p1",
  generatedAt: "2026-10-27T14:40:00.000Z",
  pipeline: ok({ latestRuns: [], source: null }),
  governance: unavailable("PLATFORM_UNAVAILABLE"),
  deployments: unavailable("PLATFORM_UNAVAILABLE"),
  monitoring: unavailable("PLATFORM_UNAVAILABLE"),
  recentActivity: ok([]),
  ...over,
});
const dashboard = (over) => parseDashboard(body(over));

const noop = () => {};
const view = (props) =>
  renderToStaticMarkup(
    createElement(DashboardView, {
      orgSlug: "acme",
      projectId: "p1",
      error: null,
      onRetry: noop,
      ...props,
    }),
  );
const apiError = (status, code) =>
  new ApiResponseError(
    { status, code, detail: "No.", correlationId: "c1" },
    new globalThis.Response(null, { status }),
  );
const project = { id: "p1", name: "ChainVault", framework: "Hardhat", lifecycle: "active" };

const fiveRuns = [
  run(132, { status: "queued", outcome: null, finishedAt: null, durationMs: null }),
  run(131, { status: "running", outcome: null, finishedAt: null, durationMs: null }),
  run(130, { outcome: "policy_blocked" }),
  run(129, { outcome: "execution_error", createdAt: "2026-10-26T09:00:00.000Z" }),
  run(128),
];

test("[AC-P-50] the numbers match the runs list: one row per run, newest first, with their status", () => {
  const html = view({
    project,
    data: dashboard({ pipeline: ok({ latestRuns: fiveRuns, source }) }),
  });
  const recent = html.slice(html.indexOf('id="dashboard-runs"'));
  const numbers = [...recent.matchAll(/>#(\d+)</g)].map((match) => Number(match[1]));
  assert.deepEqual(numbers.slice(0, 5), [132, 131, 130, 129, 128]);
  for (const label of ["Queued", "Running", "Policy blocked", "Execution error", "Passed"]) {
    assert.ok(recent.includes(label), label);
  }
  assert.match(recent, /href="\/orgs\/acme\/projects\/p1\/build\/runs\/132"/);
  assert.match(recent, />Oct 26</);
  assert.match(html, /1 running · 1 queued/);
  assert.deepEqual(
    runCounts(
      dashboard({ pipeline: ok({ latestRuns: fiveRuns, source }) }).pipeline.data.latestRuns,
    ),
    {
      running: 1,
      queued: 1,
    },
  );
});

test("[AC-P-50] happening now shows only runs that are not finished", () => {
  const html = view({
    project,
    data: dashboard({ pipeline: ok({ latestRuns: fiveRuns, source }) }),
  });
  const now = html.slice(html.indexOf('id="dashboard-now"'), html.indexOf('id="dashboard-health"'));
  assert.match(now, /Run #132/);
  assert.match(now, /Run #131/);
  assert.doesNotMatch(now, /Run #130/);
});

test("[AC-P-50] a new project shows empty states, not errors", () => {
  const html = view({ project, data: dashboard() });
  assert.match(html, /No run is running or queued\./);
  assert.match(html, /No runs yet\./);
  assert.match(html, /No activity yet\./);
  assert.match(html, /No repository connected/);
  assert.doesNotMatch(html, /role="alert"/);
});

test("[AC-#294] one failing summary shows a partial error, not a blank page", () => {
  const html = view({
    project,
    data: dashboard({
      pipeline: unavailable(),
      recentActivity: ok([event()]),
    }),
  });
  assert.match(html, /Pipeline status is unavailable right now\./);
  assert.match(html, /Recent runs is unavailable right now\./);
  assert.match(html, /Reference: corr-123/);
  // The healthy card still renders its data.
  assert.match(html, /Run approved/);
  assert.match(html, /Priya Perera/);
  // The page itself is still there.
  assert.match(html, />ChainVault<\/h1>/);
});

test("[AC-#294] a failed section offers a retry", () => {
  const html = view({ project, data: dashboard({ pipeline: unavailable() }) });
  assert.match(html, /Try again/);
});

test("[AC-#294] a member without audit.view sees a plain note, not an error", () => {
  const html = view({
    project,
    data: dashboard({ recentActivity: unavailable("M5_FORBIDDEN") }),
  });
  assert.match(html, /shown to the project manager and organization admins/);
  assert.doesNotMatch(html, /Recent activity is unavailable right now/);
});

test("[AC-P-50] recent activity links to what it can and to the audit trail", () => {
  const deployment = "0190f000-0000-7000-8000-0000000000d1";
  const html = view({
    project,
    data: dashboard({
      recentActivity: ok([
        event({
          action: "m2.deployment.requested",
          resource: { type: "deployment", id: deployment },
        }),
      ]),
    }),
  });
  assert.match(html, /Deployment requested/);
  assert.match(html, new RegExp(`href="/orgs/acme/projects/p1/deployments/${deployment}"`));
  assert.match(html, /href="\/orgs\/acme\/projects\/p1\/audit"/);
});

test("[AC-P-50] the header shows the project, its repository and the GitHub connection", () => {
  const html = view({
    project,
    data: dashboard({ pipeline: ok({ latestRuns: [], source }) }),
  });
  assert.match(html, />ChainVault<\/h1>/);
  assert.match(html, /chainops-team\/chainvault · Hardhat · main/);
  assert.match(html, /GitHub connected/);
  const broken = view({
    project,
    data: dashboard({
      pipeline: ok({ latestRuns: [], source: { ...source, installationStatus: "disconnected" } }),
    }),
  });
  assert.match(broken, /GitHub disconnected/);
});

test("[AC-P-50] the page still opens before the project list has loaded", () => {
  const html = view({ project: undefined, data: dashboard() });
  assert.match(html, />Project<\/h1>/);
});

test("[AC-#294] loading, a failed request and lost access", () => {
  assert.match(view({ data: undefined }), /Loading the dashboard/);
  assert.match(
    view({ data: undefined, error: apiError(503, "PLATFORM_UNAVAILABLE") }),
    /Try again/,
  );
  // Access lost while data is on screen: the data goes, not just a banner.
  const lost = view({ data: dashboard(), error: apiError(404, "PLATFORM_NOT_FOUND") });
  assert.doesNotMatch(lost, /No runs yet/);
  // A refresh that fails keeps the last result and says so.
  const stale = view({
    project,
    data: dashboard(),
    error: apiError(503, "PLATFORM_UNAVAILABLE"),
  });
  assert.match(stale, /Could not refresh\. Showing the last result\./);
  assert.match(stale, /No runs yet/);
});

test("[AC-#294] a response in another shape is unreadable, not half shown", () => {
  assert.throws(() => parseDashboard(null), UnreadableDashboardError);
  assert.throws(
    () => parseDashboard(body({ pipeline: { status: "maybe" } })),
    UnreadableDashboardError,
  );
  assert.throws(
    () =>
      parseDashboard(body({ pipeline: ok({ latestRuns: [{ runNumber: "x" }], source: null }) })),
    UnreadableDashboardError,
  );
  assert.throws(
    () => parseDashboard(body({ recentActivity: ok("nope") })),
    UnreadableDashboardError,
  );
});

test("[AC-#294] sections whose cards are not built yet do not break the parser", () => {
  const parsed = parseDashboard(
    body({ governance: ok({ pendingApprovalCount: 2 }), monitoring: ok({ anything: true }) }),
  );
  assert.equal(parsed.pipeline.status, "ok");
  assert.equal("governance" in parsed, false);
});
