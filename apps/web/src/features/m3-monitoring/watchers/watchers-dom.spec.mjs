import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link" || specifier === "#api/client")
      return { url: stubs, shortCircuit: true };
    if (specifier === "next/image")
      return { url: new URL("./test-image-stub.mjs", import.meta.url).href, shortCircuit: true };
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* Try the next module extension. */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
const { WatchersScreen, WatcherScreen } = await import("./watchers-screen.tsx");
const { respondWith, reply, watcher, calls } = await import("./test-stubs.mjs");
const clients = [];
const { document } = globalThis;
Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
function mount(component, props = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(component, {
        orgSlug: "chainops-team",
        projectId: "019ae000-0000-7000-8000-000000000301",
        ...props,
      }),
    ),
  );
}
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});
test("[AC-M3.1.F04-01] renders all six exact watcher states and real cursor navigation", async () => {
  respondWith((_path, init) =>
    reply(
      200,
      init.params.query.cursor
        ? { items: [watcher({ contractName: "Next contract" })], nextCursor: null }
        : {
            items: ["starting", "active", "lagging", "paused", "disconnected", "error"].map(
              (state, index) =>
                watcher({
                  id: `id-${index}`,
                  state,
                  pauseReason: state === "paused" ? "superseded" : null,
                }),
            ),
            nextCursor: "019ae000-0000-7000-8000-000000000b02",
          },
    ),
  );
  mount(WatchersScreen);
  await screen.findByText("Superseded");
  for (const state of ["Starting", "Active", "Lagging", "Paused", "Disconnected", "Error"])
    assert.ok(screen.getAllByText(state).length);
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Next contract");
  assert.ok(calls.at(-1).init.params.query.cursor);
  assert.equal(screen.getByRole("button", { name: "Next page" }).disabled, true);
});
test("[AC-M3.1.F04-01] search changes only the current page and detail links retain the row identity", async () => {
  respondWith(() =>
    reply(200, {
      items: [
        watcher(),
        watcher({ id: "019ae000-0000-7000-8000-000000000b02", contractName: "Token" }),
      ],
      nextCursor: null,
    }),
  );
  mount(WatchersScreen);
  await screen.findByText("Token");
  fireEvent.change(
    screen.getByRole("textbox", { name: "Search contracts or addresses on this page" }),
    { target: { value: "Token" } },
  );
  assert.equal(screen.queryByText("Escrow"), null);
  assert.ok(
    screen
      .getByRole("link", { name: "View details →" })
      .href.endsWith("/watchers/019ae000-0000-7000-8000-000000000b02"),
  );
});
test("[AC-M3.1.F04-01] missing checkpoint is not displayed as a synced block", async () => {
  respondWith(() => reply(200, watcher({ lastIndexedBlock: null, checkpointSavedAt: null })));
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByRole("heading", { name: "Watcher · Escrow" });
  assert.ok(screen.getByText("Not available"));
  assert.ok(screen.getByText(/Checkpoint saved: Not indexed yet/));
  assert.ok(screen.getByText("Released(uint256)"));
});
test("[AC-M3.1.F01-01] an inaccessible watcher shows the API denial without fixture fallback", async () => {
  respondWith(() =>
    reply(404, {
      type: "urn:chainops:problem:platform-not-found",
      title: "Not found",
      status: 404,
      code: "PLATFORM_NOT_FOUND",
      detail: "Not found, or you don't have access.",
    }),
  );
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByText(/Not found, or you don't have access/);
  assert.equal(screen.queryByText("Escrow"), null);
});
test("[AC-M3.1.F01-01] no watchers presents an honest empty state", async () => {
  respondWith(() => reply(200, { items: [], nextCursor: null }));
  mount(WatchersScreen);
  await screen.findByRole("heading", { name: "No watchers yet" });
  assert.equal(within(screen.getByRole("table")).queryByText("Escrow"), null);
});
