import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
const stubs = new URL("../watchers/test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link" || specifier === "#api/client")
      return { url: stubs, shortCircuit: true };
    if (specifier === "next/image")
      return {
        url: new URL("../watchers/test-image-stub.mjs", import.meta.url).href,
        shortCircuit: true,
      };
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
const { FailuresScreen, FailureScreen } = await import("./failures-screen.tsx");
const { respondWith, reply } = await import("../watchers/test-stubs.mjs");
Object.defineProperty(globalThis.document, "visibilityState", {
  value: "visible",
  configurable: true,
});
const scope = { orgSlug: "chainops-team", projectId: "019ae000-0000-7000-8000-000000000301" };
function failure(overrides = {}) {
  return {
    id: "019ae000-0000-7000-8000-000000050001",
    watcherId: "019ae000-0000-7000-8000-000000000b01",
    contractName: "Escrow",
    contractAddress: `0x${"11".repeat(20)}`,
    chainId: "11155111",
    type: "M1_RPC_ERROR",
    status: "error",
    retryCount: "0",
    firstFailedAt: "2026-12-20T10:00:00Z",
    lastFailedAt: "2026-12-20T10:00:00Z",
    nextRetryAt: null,
    recoveredAt: null,
    createdAt: "2026-12-20T10:00:00Z",
    ...overrides,
  };
}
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
test("[AC-M3.5.F01] rows link to actual failure identity and show the real status label", async () => {
  respondWith(() => reply(200, { items: [failure()], nextCursor: null }));
  mount(FailuresScreen);
  const link = await screen.findByRole("link", { name: "View →" });
  assert.equal(
    link.getAttribute("href"),
    `/orgs/chainops-team/projects/${scope.projectId}/monitoring/failures/${failure().id}`,
  );
  assert.ok(screen.getByText("RPC connection failed"));
  assert.ok(screen.getAllByText("Error").length);
});
test("[AC-M3.5.F01] search and status filter the current page only", async () => {
  respondWith(() =>
    reply(200, {
      items: [
        failure(),
        failure({
          id: "019ae000-0000-7000-8000-000000050002",
          contractName: "Token",
          status: "retrying",
          type: "M2_UNKNOWN",
        }),
      ],
      nextCursor: null,
    }),
  );
  mount(FailuresScreen);
  await screen.findByText("Token");
  fireEvent.change(
    screen.getByRole("textbox", { name: "Search failures or contracts on this page" }),
    { target: { value: "Token" } },
  );
  assert.equal(screen.queryByText("Escrow"), null);
  fireEvent.change(
    screen.getByRole("textbox", { name: "Search failures or contracts on this page" }),
    { target: { value: "" } },
  );
  fireEvent.change(screen.getByLabelText("Status on this page"), {
    target: { value: "error" },
  });
  assert.equal(screen.queryByText("Token"), null);
  assert.ok(screen.getByText("Escrow"));
});
test("[AC-M3.5.F01] a retrying failure shows its next retry time and watcher link", async () => {
  respondWith(() =>
    reply(
      200,
      failure({ status: "retrying", retryCount: "2", nextRetryAt: "2026-12-20T10:05:00Z" }),
    ),
  );
  mount(FailureScreen, { failureId: failure().id });
  await screen.findByText("RPC connection failed");
  assert.ok(screen.getByText("Sepolia"));
  const retryTime = globalThis.document.querySelector('time[datetime="2026-12-20T10:05:00.000Z"]');
  assert.ok(retryTime);
  assert.match(retryTime.parentElement.textContent, /Next automatic retry:/);
  assert.ok(
    screen
      .getByRole("link", { name: "View watcher settings" })
      .href.endsWith(`/watchers/${failure().watcherId}`),
  );
});
test("[AC-M3.5.F01] a recovered failure needs no action", async () => {
  respondWith(() =>
    reply(
      200,
      failure({ status: "recovered", recoveredAt: "2026-12-20T10:10:00Z", retryCount: "1" }),
    ),
  );
  mount(FailureScreen, { failureId: failure().id });
  await screen.findByText("Recovered");
  const recoveredTime = globalThis.document.querySelector(
    'time[datetime="2026-12-20T10:10:00.000Z"]',
  );
  assert.ok(recoveredTime);
  assert.match(recoveredTime.parentElement.textContent, /Recovered .*No action needed\./);
});
test("[AC-M3.5.F01] an inaccessible failure shows denial without fixture fallback", async () => {
  respondWith(() =>
    reply(404, {
      status: 404,
      code: "PLATFORM_NOT_FOUND",
      title: "Not found",
      detail: "Not found, or you don't have access.",
    }),
  );
  mount(FailureScreen, { failureId: failure().id });
  await screen.findByText(/Not found, or you don't have access/);
  assert.equal(screen.queryByText("RPC connection failed"), null);
});
test("[AC-M3.5.F01] transient list errors support retry", async () => {
  let failed = true;
  respondWith(() =>
    failed
      ? reply(503, { status: 503, code: "PLATFORM_UNAVAILABLE", title: "Unavailable" })
      : reply(200, { items: [failure()], nextCursor: null }),
  );
  mount(FailuresScreen);
  await screen.findByRole("button", { name: "Try again" });
  failed = false;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByRole("link", { name: "View →" });
});
