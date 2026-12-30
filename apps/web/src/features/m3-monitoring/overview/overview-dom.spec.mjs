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
  resolve(specifier, context, nextResolve) {
    if (["next/link", "#api/client"].includes(specifier)) return { url: stubs, shortCircuit: true };
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier))
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* Try next extension. */
        }
      }
    return nextResolve(specifier, context);
  },
});
const { OverviewScreen } = await import("./overview-screen.tsx");
const { respondWith, reply, calls } = await import("../watchers/test-stubs.mjs");
const { document } = globalThis;
Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
const clients = [];
const scope = { orgSlug: "chainops-team", projectId: "019ae000-0000-7000-8000-000000000301" };

function summary(overrides = {}) {
  return {
    networks: ["31337", "11155111"],
    chainId: "31337",
    watchers: { healthy: 2, total: 3, lagging: 1, disconnected: 0, errors: 0 },
    eventsIndexed24h: 248,
    lastIndexedBlock: "7842311",
    synced: false,
    throughput: Array.from({ length: 24 }, (_, i) => ({
      hour: new Date(Date.UTC(2026, 11, 23, i)).toISOString(),
      series: i === 10 ? { Deposited: 3, Released: 1 } : {},
    })),
    monitoredContracts: [
      {
        watcherId: "019ae000-0000-7000-8000-000000000b01",
        contractName: "Escrow",
        contractAddress: `0x${"12".repeat(20)}`,
        chainId: "31337",
        eventCount: 4,
        lastIndexedBlock: "7842300",
        state: "active",
      },
    ],
    monitoredContractsTotal: 1,
    ...overrides,
  };
}
function mount(component, props = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(component, { ...scope, ...props }),
    ),
  );
}
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});
test("[#276] metric cards, chart and the monitored contracts table render with correct values", async () => {
  respondWith(() => reply(200, summary()));
  mount(OverviewScreen);
  await screen.findByText("248");
  assert.ok(screen.getByText("2 / 3"));
  assert.ok(screen.getByText("7842311"));
  assert.ok(screen.getByText("Watchers lagging"));
  assert.ok(screen.getByText("1 lagging"));
  assert.ok(screen.getByText("Monitored Contracts (1)"));
  assert.ok(screen.getByText("Escrow"));
  assert.ok(screen.getByText("4 events"));
  assert.ok(screen.getByRole("link", { name: "Configure →" }));
});
test("[#276] FR-M3-026: a project with no watchers shows the empty state, not a zeroed table", async () => {
  respondWith(() =>
    reply(
      200,
      summary({
        watchers: { healthy: 0, total: 0, lagging: 0, disconnected: 0, errors: 0 },
        monitoredContracts: [],
        monitoredContractsTotal: 0,
      }),
    ),
  );
  mount(OverviewScreen);
  await screen.findByText("No watchers configured");
  assert.equal(screen.queryByText("Monitored Contracts"), null);
});
test("[#574] the chart shows a y-axis scale and only every fourth hour as an x-axis label", async () => {
  respondWith(() => reply(200, summary()));
  const { container } = mount(OverviewScreen);
  await screen.findByText("248");
  assert.deepEqual(
    [...container.querySelectorAll(".axis span")].map((node) => node.textContent),
    ["3", "2", "1", "0"],
  );
  const bucketLabels = [...container.querySelectorAll(".bucketLabel")].map(
    (node) => node.textContent,
  );
  assert.equal(bucketLabels.length, 24);
  bucketLabels.forEach((text, index) => {
    assert.equal(
      text !== "",
      index % 4 === 0,
      `bucket ${index} label should be ${index % 4 === 0 ? "shown" : "empty"}`,
    );
  });
});
test("[#276] switching the network re-queries the overview for the selected chain", async () => {
  respondWith(() => reply(200, summary()));
  mount(OverviewScreen);
  await screen.findByText("248");
  fireEvent.change(screen.getByLabelText("Network"), { target: { value: "11155111" } });
  await waitFor(() => assert.equal(calls.at(-1)?.init.params.query.chainId, "11155111"));
});
