// Click-level tests for the run Artifacts tab (M1.5.F01, F-03a) in jsdom. The HTTP boundary
// (`#api/client`) is a stub; the panel, table and error display are real.
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement, StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";

const at = (path) => new URL(path, import.meta.url).href;
const replaced = {
  "next/link": at("../../m5-platform/orgs/test-stubs.mjs"),
  "#api/client": at("../../m5-platform/project-wizard/test-api-stub.mjs"),
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (replaced[specifier]) return { url: replaced[specifier], shortCircuit: true };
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

const { ArtifactsPanel, RunArtifactsScreen, RunTabs } = await import("./index.ts");
const { calls, handlers } = await import("../../m5-platform/project-wizard/test-api-stub.mjs");
const { Response, window } = globalThis;

const PATH = "/api/v1/projects/{projectId}/runs/{runNumber}/artifacts";
const SHA_A = "a".repeat(64);
const SHA_B = "b".repeat(64);
const reply = (status, data) => {
  const response = Response.json(data, { status });
  return status < 400 ? { data, response } : { error: data, response };
};
const item = (overrides) => ({
  artifactId: "a1",
  runId: "r1",
  contractName: "Escrow",
  sourcePath: "contracts/Escrow.sol",
  kind: "deployable",
  sha256: SHA_A,
  sizeBytes: 100,
  compilerVersion: "0.8.28",
  createdAt: "2026-10-26T14:12:00.000Z",
  integrity: "verified",
  ...overrides,
});
const MOCK = item({
  artifactId: "a2",
  contractName: "MockToken",
  sourcePath: "contracts/mocks/MockToken.sol",
  kind: "test_only",
  sha256: SHA_B,
});

function mount(element) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  render(createElement(StrictMode, null, createElement(QueryClientProvider, { client }, element)));
}
const panel = () => mount(createElement(ArtifactsPanel, { projectId: "p1", runNumber: 128 }));

after(() => window.close());
afterEach(() => {
  cleanup();
  calls.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
});

test("[AC-M1.5.F01-01] a passed run lists each contract with its SHA-256", async () => {
  handlers[`GET ${PATH}`] = () => reply(200, { runNumber: 128, items: [item(), MOCK] });
  panel();
  await screen.findByText("2 contract artifacts");
  const table = screen.getByRole("table");
  const rows = within(table).getAllByRole("row").slice(1);
  assert.equal(rows.length, 2);
  assert.ok(within(rows[0]).getByText("Escrow"));
  assert.ok(within(rows[0]).getByText("contracts/Escrow.sol"));
  assert.ok(within(rows[0]).getByText("Escrow.json"));
  assert.equal(within(rows[0]).getByLabelText(`SHA-256 ${SHA_A}`).title, SHA_A);
  assert.ok(within(rows[1]).getByLabelText(`SHA-256 ${SHA_B}`));
  assert.deepEqual(calls[0].init.params.path, { projectId: "p1", runNumber: 128 });
});

test("[AC-M1.5.F01-04] Test contracts and mocks are marked Test only", async () => {
  handlers[`GET ${PATH}`] = () => reply(200, { runNumber: 128, items: [item(), MOCK] });
  panel();
  await screen.findByText("2 contract artifacts");
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
  assert.ok(within(rows[0]).getByText("Deployable"));
  assert.ok(within(rows[1]).getByText("Test only"));
  assert.equal(within(rows[1]).queryByText("Deployable"), null);
});

test("[AC-M1.5.F01-03] a stored file that was changed is flagged and the run says so", async () => {
  handlers[`GET ${PATH}`] = () =>
    reply(200, { runNumber: 128, items: [item({ integrity: "failed" }), MOCK] });
  panel();
  const alert = await screen.findByRole("alert");
  assert.match(alert.textContent, /1 stored file no longer matches its SHA-256 and was refused/);
  const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
  assert.ok(within(rows[0]).getByText(/Integrity check failed/));
  assert.equal(within(rows[1]).queryByText(/Integrity check failed/), null);
  assert.equal(screen.queryByText(/Every stored file matches/), null);
});

test("every file matching its SHA-256 is said once", async () => {
  handlers[`GET ${PATH}`] = () => reply(200, { runNumber: 128, items: [item()] });
  panel();
  await screen.findByText("1 contract artifact");
  assert.ok(screen.getByText(/Every stored file matches its SHA-256/));
  assert.equal(screen.queryByRole("alert"), null);
});

test("a run with no artifacts says so instead of showing an empty table", async () => {
  handlers[`GET ${PATH}`] = () => reply(200, { runNumber: 129, items: [] });
  panel();
  await screen.findByText("No artifacts yet");
  assert.equal(screen.queryByRole("table"), null);
});

test("a run the caller cannot see shows the problem, without a retry button", async () => {
  handlers[`GET ${PATH}`] = () =>
    reply(404, { status: 404, code: "PLATFORM_NOT_FOUND", detail: "x", correlationId: "c-1" });
  panel();
  await screen.findByText(/Not found, or you don't have access/);
  assert.equal(screen.queryByRole("button", { name: "Try again" }), null);
});

test("an unreadable answer is an error with a retry, never a half table", async () => {
  handlers[`GET ${PATH}`] = () => reply(200, { runNumber: 128, items: [{ nope: true }] });
  panel();
  await screen.findByText("Artifacts could not be loaded");
  assert.ok(screen.getByRole("button", { name: "Try again" }));
  assert.equal(screen.queryByRole("table"), null);
});

test("the screen links back to the runs and the run", async () => {
  handlers[`GET ${PATH}`] = () => reply(200, { runNumber: 128, items: [item()] });
  mount(createElement(RunArtifactsScreen, { orgSlug: "acme", projectId: "p1", runNumber: 128 }));
  await screen.findByText("1 contract artifact");
  assert.ok(screen.getByRole("heading", { level: 1, name: "Pipeline Run #128" }));
  assert.equal(
    screen.getByRole("link", { name: "Pipeline Run #128" }).getAttribute("href"),
    "/orgs/acme/projects/p1/build/runs/128",
  );
  assert.equal(
    screen.getByRole("link", { name: "← All pipeline runs" }).getAttribute("href"),
    "/orgs/acme/projects/p1/build",
  );
});

test("[AC-M1.5.F01] the Artifacts tab is reachable from the run and marks itself current", async () => {
  handlers[`GET ${PATH}`] = () => reply(200, { runNumber: 128, items: [item()] });
  mount(createElement(RunArtifactsScreen, { orgSlug: "acme", projectId: "p1", runNumber: 128 }));
  await screen.findByText("1 contract artifact");
  const tabs = screen.getByRole("navigation", { name: "Run sections" });
  const summary = within(tabs).getByRole("link", { name: "Summary" });
  const artifacts = within(tabs).getByRole("link", { name: "Artifacts" });
  assert.equal(summary.getAttribute("href"), "/orgs/acme/projects/p1/build/runs/128");
  assert.equal(artifacts.getAttribute("href"), "/orgs/acme/projects/p1/build/runs/128/artifacts");
  assert.equal(artifacts.getAttribute("aria-current"), "page");
  assert.equal(summary.getAttribute("aria-current"), null);
});

test("[AC-M1.5.F01] on the run's Summary the Artifacts tab is a link to the artifacts screen", () => {
  mount(
    createElement(RunTabs, { orgSlug: "acme", projectId: "p1", runNumber: 7, current: "summary" }),
  );
  const tabs = screen.getByRole("navigation", { name: "Run sections" });
  assert.equal(
    within(tabs).getByRole("link", { name: "Summary" }).getAttribute("aria-current"),
    "page",
  );
  assert.equal(
    within(tabs).getByRole("link", { name: "Artifacts" }).getAttribute("href"),
    "/orgs/acme/projects/p1/build/runs/7/artifacts",
  );
});
