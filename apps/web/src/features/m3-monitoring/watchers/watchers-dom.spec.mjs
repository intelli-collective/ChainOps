import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, fireEvent, within, waitFor } from "@testing-library/react";
const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (["next/link", "next/navigation", "#api/client"].includes(specifier))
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
const { CreateWatcherScreen } = await import("./create-watcher-screen.tsx");
const { respondWith, reply, watcher, calls, pushed } = await import("./test-stubs.mjs");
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
test("[#272] without manage access, no Disconnect or Resume control is shown", async () => {
  respondWith(() => reply(200, watcher({ canManage: false })));
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByRole("heading", { name: "Watcher · Escrow" });
  assert.equal(screen.queryByRole("button", { name: "Disconnect" }), null);
});
test("[#272] Disconnect pauses an active watcher and the row refreshes", async () => {
  let paused = false;
  respondWith((path, _init, method) => {
    if (method === "POST") {
      paused = true;
      return reply(200, watcher({ state: "paused", pauseReason: "user", canManage: true }));
    }
    return reply(
      200,
      watcher({
        canManage: true,
        state: paused ? "paused" : "active",
        pauseReason: paused ? "user" : null,
      }),
    );
  });
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByRole("button", { name: "Disconnect" });
  fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
  await screen.findByRole("button", { name: "Resume monitoring" });
  assert.equal(
    calls.find((call) => call.method === "POST").path,
    "/api/v1/projects/{projectId}/watchers/{watcherId}/pause",
  );
  assert.ok(screen.getByText("User"));
});
test("[#272] Resume monitoring restarts a paused watcher", async () => {
  let resumed = false;
  respondWith((_path, _init, method) => {
    if (method === "POST") {
      resumed = true;
      return reply(200, watcher({ state: "starting", pauseReason: null, canManage: true }));
    }
    return reply(
      200,
      watcher(
        resumed
          ? { state: "starting", pauseReason: null, canManage: true }
          : { state: "paused", pauseReason: "user", canManage: true },
      ),
    );
  });
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByRole("button", { name: "Resume monitoring" });
  fireEvent.click(screen.getByRole("button", { name: "Resume monitoring" }));
  await screen.findByText("Starting");
  assert.equal(
    calls.find((call) => call.method === "POST").path,
    "/api/v1/projects/{projectId}/watchers/{watcherId}/resume",
  );
});
test("[#272] a watcher paused for Local network reset offers no Resume control", async () => {
  respondWith(() =>
    reply(200, watcher({ state: "paused", pauseReason: "local_network_reset", canManage: true })),
  );
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByText("Local network reset");
  assert.equal(screen.queryByRole("button", { name: "Resume monitoring" }), null);
});
test("[#272] a refused command shows its field message and leaves state unchanged", async () => {
  respondWith((_path, _init, method) =>
    method === "POST"
      ? reply(409, {
          type: "urn:chainops:problem:m3-watcher-resume-not-allowed",
          title: "Ineligible",
          status: 409,
          code: "M3_WATCHER_RESUME_NOT_ALLOWED",
          detail: "ignored server detail",
          correlationId: "019ae000-0000-7000-8000-000000000c99",
        })
      : reply(200, watcher({ state: "paused", pauseReason: "superseded", canManage: true })),
  );
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByRole("button", { name: "Resume monitoring" });
  fireEvent.click(screen.getByRole("button", { name: "Resume monitoring" }));
  await screen.findByText("This contract no longer exists on the local chain.");
  assert.ok(screen.getByText("Superseded"));
});
test("[#288] the watchers list shows Add Contract only when canManage is true", async () => {
  respondWith(() => reply(200, { items: [], nextCursor: null, canManage: true }));
  mount(WatchersScreen);
  await screen.findByRole("heading", { name: "No watchers yet" });
  assert.ok(screen.getByRole("link", { name: "Add contract →" }));
});
test("[#288] the watchers list hides Add Contract without manage access", async () => {
  respondWith(() => reply(200, { items: [], nextCursor: null, canManage: false }));
  mount(WatchersScreen);
  await screen.findByRole("heading", { name: "No watchers yet" });
  assert.equal(screen.queryByRole("link", { name: "Add contract →" }), null);
});
test("[#288] Remove hides a running watcher and returns to the watchers list", async () => {
  respondWith((_path, _init, method) =>
    method === "DELETE"
      ? reply(204, undefined)
      : reply(200, watcher({ canManage: true, state: "active" })),
  );
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByRole("button", { name: "Remove" });
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await waitFor(() => assert.ok(pushed.length));
  assert.equal(
    calls.find((call) => call.method === "DELETE").path,
    "/api/v1/projects/{projectId}/watchers/{watcherId}",
  );
  assert.ok(pushed.at(-1).endsWith("/monitoring/watchers"));
});
test("[#288] a refused Remove shows its field message and leaves the watcher in place", async () => {
  respondWith((_path, _init, method) =>
    method === "DELETE"
      ? reply(409, {
          type: "urn:chainops:problem:m5-project-archived",
          title: "Ineligible",
          status: 409,
          code: "M5_PROJECT_ARCHIVED",
          detail: "ignored server detail",
          correlationId: "019ae000-0000-7000-8000-000000000c98",
        })
      : reply(200, watcher({ canManage: true, state: "active" })),
  );
  mount(WatcherScreen, { watcherId: watcher().id });
  await screen.findByRole("button", { name: "Remove" });
  fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await screen.findByText(/This project is archived/);
  assert.equal(pushed.length, 0);
});
test("[#288] Add Monitored Contract loads targets, submits the choice, and returns to the list", async () => {
  respondWith((_path, init, method) =>
    method === "GET"
      ? reply(200, {
          items: [
            {
              registryEntryId: "019ae000-0000-7000-8000-000000330001",
              contractName: "Escrow",
              contractAddress: `0x${"c1".repeat(20)}`,
              network: "local_hardhat",
            },
          ],
        })
      : reply(201, watcher({ id: "019ae000-0000-7000-8000-000000330099" })),
  );
  mount(CreateWatcherScreen);
  await screen.findByRole("option", { name: /Escrow/ });
  fireEvent.change(screen.getByLabelText(/Registered contract/), {
    target: { value: "019ae000-0000-7000-8000-000000330001" },
  });
  assert.ok(screen.getByText("Local Hardhat"));
  fireEvent.click(screen.getByRole("button", { name: "Add contract →" }));
  await waitFor(() => assert.ok(pushed.length));
  const submitted = calls.find((call) => call.method === "POST");
  assert.equal(submitted.init.body.registryEntryId, "019ae000-0000-7000-8000-000000330001");
  assert.ok(pushed.at(-1).endsWith("/monitoring/watchers"));
});
test("[#288] Add Monitored Contract shows a refusal and leaves the picker open", async () => {
  respondWith((_path, _init, method) =>
    method === "GET"
      ? reply(200, {
          items: [
            {
              registryEntryId: "019ae000-0000-7000-8000-000000330099",
              contractName: "Escrow",
              contractAddress: `0x${"c2".repeat(20)}`,
              network: "local_hardhat",
            },
          ],
        })
      : reply(409, {
          type: "urn:chainops:problem:m3-registry-entry-not-watchable",
          title: "Ineligible",
          status: 409,
          code: "M3_REGISTRY_ENTRY_NOT_WATCHABLE",
          detail: "ignored server detail",
          correlationId: "019ae000-0000-7000-8000-000000000c97",
        }),
  );
  mount(CreateWatcherScreen);
  await screen.findByRole("option", { name: /Escrow/ });
  fireEvent.change(screen.getByLabelText(/Registered contract/), {
    target: { value: "019ae000-0000-7000-8000-000000330099" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add contract →" }));
  await screen.findByText("This entry was reset and can't be watched.");
  assert.equal(pushed.length, 0);
});
