import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
const stubs = new URL("../watchers/test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (["next/link", "#api/client"].includes(specifier)) return { url: stubs, shortCircuit: true };
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier))
      for (const ext of [".ts", ".tsx"]) {
        try {
          return next(specifier + ext, context);
        } catch {
          /* next extension */
        }
      }
    return next(specifier, context);
  },
});
const { AlertsScreen, AlertScreen } = await import("./alerts-screen.tsx");
const { respondWith, reply, calls } = await import("../watchers/test-stubs.mjs");
Object.defineProperty(globalThis.document, "visibilityState", {
  value: "visible",
  configurable: true,
});
const scope = { orgSlug: "chainops-team", projectId: "019ae000-0000-7000-8000-000000000301" };
const row = {
  id: "019ae000-0000-7000-8000-000000040001",
  ruleId: "019ae000-0000-7000-8000-000000030001",
  ruleVersion: 1,
  registryEntryId: "019ae000-0000-7000-8000-000000000a01",
  ruleName: "Released volume",
  contractName: "Escrow",
  contractAddress: "0x" + "12".repeat(20),
  eventSignature: "Released(uint256)",
  severity: "warning",
  state: "open",
  occurrences: "9007199254740993",
  firstTriggeredAt: "2026-12-20T10:00:00Z",
  lastTriggeredAt: "2026-12-20T11:00:00Z",
  createdAt: "2026-12-20T11:00:01Z",
};
const clients = [];
function mount(Component, props = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(Component, { ...scope, ...props }),
    ),
  );
}
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((c) => c.clear());
});
test("[AC-M3.7.F01-01] rows link to actual alert identity and status filters reset the cursor", async () => {
  respondWith(() => reply(200, { items: [row], nextCursor: "next" }));
  mount(AlertsScreen);
  const link = await screen.findByRole("link", { name: row.ruleName });
  assert.equal(
    link.getAttribute("href"),
    `/orgs/chainops-team/projects/${scope.projectId}/alerts/${row.id}`,
  );
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page 2");
  fireEvent.click(screen.getByRole("button", { name: "Acknowledged", exact: true }));
  await waitFor(() => assert.equal(calls.at(-1).init.params.query.state, "acknowledged"));
  assert.equal(calls.at(-1).init.params.query.cursor, undefined);
  await screen.findByText("Page 1");
});
test("[AC-M3.7.F01-01] page search and severity filter are functional", async () => {
  respondWith(() => reply(200, { items: [row], nextCursor: null }));
  mount(AlertsScreen);
  await screen.findByRole("link", { name: row.ruleName });
  fireEvent.change(screen.getByLabelText("Search this page"), { target: { value: "missing" } });
  assert.equal(screen.queryByRole("link", { name: row.ruleName }), null);
  fireEvent.change(screen.getByLabelText("Search this page"), { target: { value: "" } });
  fireEvent.change(screen.getByLabelText("Severity on this page"), {
    target: { value: "critical" },
  });
  assert.equal(screen.queryByRole("link", { name: row.ruleName }), null);
});
test("[AC-M3.7.F01-01] alert details retain exact counts and escape chain/rule text", async () => {
  respondWith(() =>
    reply(200, {
      ...row,
      ruleName: "<script>alert(1)</script>",
      windows: [
        {
          start: row.firstTriggeredAt,
          end: row.lastTriggeredAt,
          observedCount: "1267650600228229401496703205376",
          invalidatedAt: null,
        },
      ],
      windowsLimited: true,
      allowedCommands: [],
      history: [],
      historyLimited: false,
    }),
  );
  mount(AlertScreen, { alertId: row.id });
  await screen.findByText(row.occurrences);
  assert.ok(screen.getByRole("heading", { name: "<script>alert(1)</script>" }));
  assert.equal(globalThis.document.querySelector("script"), null);
  assert.ok(screen.getByText("1267650600228229401496703205376 events"));
  assert.ok(screen.getByText("Showing the latest 50 matching windows."));
  assert.ok(screen.getByRole("button", { name: "Copy contract address" }));
});
test("[AC-M3.2.F03-01] a window taken back by a reorg is marked invalid; the alert stays open", async () => {
  respondWith(() =>
    reply(200, {
      ...row,
      occurrences: "0",
      allowedCommands: [],
      history: [],
      historyLimited: false,
      windows: [
        {
          start: row.firstTriggeredAt,
          end: row.lastTriggeredAt,
          observedCount: "1",
          invalidatedAt: row.lastTriggeredAt,
        },
      ],
      windowsLimited: false,
    }),
  );
  mount(AlertScreen, { alertId: row.id });
  assert.ok(await screen.findByText("1 events · Invalidated"));
  assert.ok(screen.getByText(/invalidated by a chain reorganization/));
  assert.equal(screen.queryByText("1 events"), null);
});
test("[AC-M3.7.F01-01] an inaccessible alert shows denial without fixture fallback", async () => {
  respondWith(() =>
    reply(404, {
      status: 404,
      code: "PLATFORM_NOT_FOUND",
      title: "Not found",
      detail: "Not found, or you don't have access.",
    }),
  );
  mount(AlertScreen, { alertId: row.id });
  await screen.findByText(/Not found, or you don't have access/);
  assert.equal(screen.queryByText(row.ruleName), null);
});
test("[AC-M3.7.F01-01] transient list errors support retry", async () => {
  let failed = true;
  respondWith(() =>
    failed
      ? reply(503, { status: 503, code: "PLATFORM_UNAVAILABLE", title: "Unavailable" })
      : reply(200, { items: [row], nextCursor: null }),
  );
  mount(AlertsScreen);
  await screen.findByRole("button", { name: "Retry" });
  failed = false;
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("link", { name: row.ruleName });
});
const detail = (overrides = {}) => ({
  ...row,
  windows: [],
  windowsLimited: false,
  allowedCommands: ["acknowledge", "resolve"],
  history: [],
  historyLimited: false,
  ...overrides,
});
test("[AC-M3.7.F03-01] acknowledge sends the shown state and note, then offers only resolve", async () => {
  respondWith((path, init, method) =>
    method === "POST"
      ? reply(200, detail({ state: "acknowledged", allowedCommands: ["resolve"] }))
      : reply(200, detail()),
  );
  mount(AlertScreen, { alertId: row.id });
  await screen.findByText("Incident requires attention");
  assert.ok(screen.getByRole("button", { name: "Resolve now" }));
  fireEvent.change(screen.getByLabelText(/Note/), { target: { value: "  Looking into it  " } });
  fireEvent.click(screen.getByRole("button", { name: "Acknowledge alert" }));
  await screen.findByText("Investigation in progress");
  const post = calls.find((call) => call.method === "POST");
  assert.equal(post.path, "/api/v1/projects/{projectId}/alerts/{alertId}/acknowledge");
  assert.deepEqual(post.init.body, { expectedState: "open", note: "Looking into it" });
  assert.deepEqual(post.init.params.path, { projectId: scope.projectId, alertId: row.id });
  assert.equal(screen.queryByRole("button", { name: "Acknowledge alert" }), null);
  assert.ok(screen.getByRole("button", { name: "Resolve alert" }));
  assert.equal(screen.getByLabelText(/Note/).value, "");
});
test("[AC-M3.7.F03-02] a resolved alert offers reopen and an empty note is sent as null", async () => {
  respondWith((path, init, method) =>
    method === "POST"
      ? reply(200, detail({ state: "open" }))
      : reply(200, detail({ state: "resolved", allowedCommands: ["reopen"] })),
  );
  mount(AlertScreen, { alertId: row.id });
  await screen.findByText("Incident closed");
  assert.equal(screen.queryByRole("button", { name: /Acknowledge|Resolve/ }), null);
  fireEvent.click(screen.getByRole("button", { name: "Reopen alert" }));
  await screen.findByText("Incident requires attention");
  const post = calls.find((call) => call.method === "POST");
  assert.equal(post.path, "/api/v1/projects/{projectId}/alerts/{alertId}/reopen");
  assert.deepEqual(post.init.body, { expectedState: "resolved", note: null });
});
test("[AC-M3.7.F03-02] without alert.handle or on an archived project no action or note is shown", async () => {
  respondWith(() => reply(200, detail({ allowedCommands: [] })));
  mount(AlertScreen, { alertId: row.id });
  await screen.findByText("Incident requires attention");
  assert.equal(screen.queryByRole("button", { name: /alert|Resolve/ }), null);
  assert.equal(screen.queryByLabelText(/Note/), null);
});
test("[AC-M3.7.F03-01] a stale alert shows the catalogue message and reloads", async () => {
  let gets = 0;
  respondWith((path, init, method) => {
    if (method === "POST")
      return reply(409, {
        status: 409,
        code: "M3_ALERT_STALE",
        detail: "server text",
        correlationId: "c-1",
      });
    gets += 1;
    return reply(200, detail());
  });
  mount(AlertScreen, { alertId: row.id });
  fireEvent.click(await screen.findByRole("button", { name: "Acknowledge alert" }));
  await screen.findByText("This alert was just updated. Reload to see the latest.");
  const before = gets;
  fireEvent.click(screen.getByRole("button", { name: "Reload alert" }));
  await waitFor(() => assert.ok(gets > before));
});
test("[AC-M3.7.F03-01] a disallowed step shows the catalogue message", async () => {
  respondWith((path, init, method) =>
    method === "POST"
      ? reply(409, {
          status: 409,
          code: "M3_ALERT_TRANSITION_NOT_ALLOWED",
          detail: "server text",
          correlationId: "c-2",
        })
      : reply(200, detail()),
  );
  mount(AlertScreen, { alertId: row.id });
  fireEvent.click(await screen.findByRole("button", { name: "Resolve now" }));
  await screen.findByText("This alert can't be changed that way.");
  assert.equal(screen.queryByRole("button", { name: "Reload alert" }), null);
});
test("[AC-M3.7.F03-03] status history lists changes newest first with names and notes as text", async () => {
  respondWith(() =>
    reply(
      200,
      detail({
        state: "resolved",
        allowedCommands: ["reopen"],
        history: [
          {
            fromState: "acknowledged",
            toState: "resolved",
            note: "<img src=x onerror=alert(1)> fixed signer",
            actorDisplayName: "Dev User",
            at: "2026-12-20T12:00:00Z",
          },
          {
            fromState: "open",
            toState: "acknowledged",
            note: null,
            actorDisplayName: null,
            at: "2026-12-20T11:30:00Z",
          },
        ],
        historyLimited: true,
      }),
    ),
  );
  mount(AlertScreen, { alertId: row.id });
  await screen.findByRole("heading", { name: "Status history" });
  const items = [...globalThis.document.querySelectorAll("li strong")].map((n) => n.textContent);
  assert.deepEqual(items.slice(-2), ["Acknowledged → Resolved", "Open → Acknowledged"]);
  assert.ok(screen.getByText("<img src=x onerror=alert(1)> fixed signer"));
  assert.equal(globalThis.document.querySelector("img[src='x']"), null);
  assert.equal(
    screen
      .getByText(/Unknown user/)
      .querySelector("time")
      .getAttribute("datetime"),
    "2026-12-20T11:30:00.000Z",
  );
  assert.ok(screen.getByText("Showing the latest 50 status changes."));
  const status = screen.getByText("Alert resolved").closest("[role='status']");
  assert.match(status.textContent, /Alert resolved/);
  assert.match(status.textContent, /Dev User/);
  assert.equal(status.querySelector("time").getAttribute("datetime"), "2026-12-20T12:00:00.000Z");
});
test("[AC-M3.7.F03-03] an alert without changes shows an empty history and no resolved banner", async () => {
  respondWith(() => reply(200, detail()));
  mount(AlertScreen, { alertId: row.id });
  await screen.findByText("No status changes yet.");
  assert.equal(screen.queryByText("Alert resolved"), null);
});
