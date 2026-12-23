import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link" || specifier === "#api/client" || specifier === "next/navigation")
      return { url: stubs, shortCircuit: true };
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
const { AddEventScreen } = await import("./add-event-screen.tsx");
const { respondWith, reply, watcher, calls, pushed } = await import("./test-stubs.mjs");
const clients = [];
const { document } = globalThis;
Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
function mount(props = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(AddEventScreen, {
        orgSlug: "chainops-team",
        projectId: "019ae000-0000-7000-8000-000000000301",
        watcherId: watcher().id,
        ...props,
      }),
    ),
  );
}
afterEach(() => {
  cleanup();
  pushed.length = 0;
  for (const client of clients.splice(0)) client.clear();
});
test("[AC-M3.1.F02-06] adding an event posts the typed signature with an idempotency key and returns to the watcher", async () => {
  respondWith((path, init) => {
    if (init.method === "POST")
      return reply(
        200,
        watcher({
          subscriptions: [
            { signature: "Released(uint256)", enabled: true },
            { signature: "TimeoutExtended(uint256)", enabled: true },
          ],
        }),
      );
    return reply(200, watcher());
  });
  mount();
  fireEvent.change(await screen.findByRole("textbox", { name: "Event" }), {
    target: { value: "TimeoutExtended(uint256)" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add event" }));
  await sleep(0);
  const post = calls.find((call) => call.method === "POST");
  assert.equal(post.init.body.eventSignature, "TimeoutExtended(uint256)");
  assert.ok(post.init.params.header["Idempotency-Key"]);
  assert.ok(pushed.at(-1)?.endsWith(`/watchers/${watcher().id}`));
});
test("[AC-M3.1.F02-07] an event outside the ABI is rejected inline", async () => {
  respondWith((path, init) => {
    if (init.method === "POST")
      return reply(400, {
        type: "urn:chainops:problem:platform-validation-failed",
        title: "Validation failed",
        status: 400,
        code: "PLATFORM_VALIDATION_FAILED",
        detail: "Some fields need attention.",
        correlationId: "019ae000-0000-7000-8000-000000000c98",
        errors: [
          {
            path: "eventSignature",
            code: "PLATFORM_VALIDATION_FAILED",
            message: "Choose an event from this contract's ABI.",
          },
        ],
      });
    return reply(200, watcher());
  });
  mount();
  fireEvent.change(await screen.findByRole("textbox", { name: "Event" }), {
    target: { value: "NotInAbi(uint256)" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add event" }));
  await screen.findByText("Choose an event from this contract's ABI.");
  assert.equal(pushed.length, 0);
});
