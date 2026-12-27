import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { createElement, act } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { RUN_OUTCOME_VALUES } from "@chainops/contracts";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/image")
      return { url: new URL("./test-image-stub.mjs", import.meta.url).href, shortCircuit: true };
    if (specifier === "next/link" || specifier === "#api/client")
      return { url: stubs, shortCircuit: true };
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
const { RunsScreen, RunScreen } = await import("./runs-screen.tsx");
const { calls, respondWith, reply, run } = await import("./test-stubs.mjs");
// jsdom has no real <dialog> behavior; the cancel-run dialog (#241) needs these to open/close.
const dialogProto = globalThis.window.HTMLDialogElement.prototype;
dialogProto.showModal ??= function () {
  this.open = true;
};
dialogProto.close ??= function () {
  this.open = false;
};
const scope = { orgSlug: "chainops-team", projectId: run().projectId };
const clients = [];
const { document, Event, Response } = globalThis;
Object.defineProperty(document, "visibilityState", {
  value: "visible",
  writable: true,
  configurable: true,
});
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

test("[AC-M1.4.F02] [C-05] renders real response outcomes, searches this page and follows cursor pagination", async () => {
  respondWith((_path, init) =>
    reply(
      200,
      init.params.query.cursor
        ? { items: [run({ runNumber: 12 })], nextCursor: null }
        : {
            items: RUN_OUTCOME_VALUES.map((outcome, index) =>
              run({ runId: `run-${index}`, runNumber: 128 + index, status: "finished", outcome }),
            ),
            nextCursor: "next-page",
          },
    ),
  );
  mount(RunsScreen);
  const link = await screen.findByRole("link", { name: "#128" });
  assert.ok(link.href.endsWith("/build/runs/128"));
  for (const text of [
    "Passed",
    "Policy blocked",
    "Compile failed",
    "Test failed",
    "Cancelled",
    "Execution error",
  ])
    assert.ok(screen.getByText(text, { selector: "span" }));
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "128" } });
  assert.equal(screen.queryByRole("link", { name: "#129" }), null);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByRole("link", { name: "#12" });
  assert.equal(calls.at(-1).init.params.query.cursor, "next-page");
  fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
  await screen.findByRole("link", { name: "#128" });
});

test("[AC-M1.4.F02] [C-05] branch all filters independently from All branches", async () => {
  respondWith(() =>
    reply(200, {
      items: [
        run({ runId: "run-all", branch: "all" }),
        run({ runId: "run-main", runNumber: 129, branch: "main" }),
      ],
      nextCursor: null,
    }),
  );
  mount(RunsScreen);
  await screen.findByRole("link", { name: "#128" });
  const filter = screen.getByRole("combobox", { name: "Filter branch on this page" });
  fireEvent.change(filter, { target: { value: "all" } });
  assert.ok(screen.getByRole("link", { name: "#128" }));
  assert.ok(screen.queryByRole("link", { name: "#129" }) === null);
  fireEvent.change(filter, { target: { value: "main" } });
  assert.ok(screen.queryByRole("link", { name: "#128" }) === null);
  assert.ok(screen.getByRole("link", { name: "#129" }));
  const unfiltered = screen.getByRole("option", { name: "All branches" });
  fireEvent.change(filter, { target: { value: unfiltered.value } });
  assert.ok(screen.getByRole("link", { name: "#128" }));
  assert.ok(screen.getByRole("link", { name: "#129" }));
});

test("[AC-M1.4.F02] [C-05] empty, outsider and unavailable APIs have distinct states", async () => {
  for (const [status, body, expected] of [
    [200, { items: [], nextCursor: null }, "No runs yet"],
    [
      404,
      { status: 404, code: "PLATFORM_NOT_FOUND", detail: "Not found", correlationId: "test" },
      "Not found or no access",
    ],
    [
      503,
      { status: 503, code: "PLATFORM_UNAVAILABLE", detail: "Unavailable", correlationId: "test" },
      "Request failed",
    ],
  ]) {
    respondWith(() => reply(status, body));
    mount(RunsScreen);
    await screen.findByRole("heading", { name: expected });
    assert.equal(screen.queryByRole("link", { name: "#128" }), null);
    cleanup();
  }
});

test("[AC-M1.4.F02] [C-05] live detail changes without refresh, stops terminal and pauses while hidden", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  let terminal = false;
  respondWith(() =>
    reply(
      200,
      run(
        terminal
          ? {
              status: "finished",
              outcome: "passed",
              stages: [{ ...run().stages[0], status: "passed", isLogTruncated: true }],
            }
          : {},
      ),
    ),
  );
  const view = mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Pipeline Run #128" });
  await screen.findByText("Compiling contracts");
  assert.equal(calls.length, 1);
  document.visibilityState = "hidden";
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await act(async () => {
    t.mock.timers.tick(6000);
  });
  assert.equal(calls.length, 1);
  document.visibilityState = "visible";
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  terminal = true;
  await act(async () => {
    t.mock.timers.tick(3000);
  });
  await screen.findByText("Output was truncated at the run log limit.");
  const count = calls.length;
  await act(async () => {
    t.mock.timers.tick(9000);
  });
  assert.equal(calls.length, count);
  view.unmount();
  await act(async () => {
    t.mock.timers.tick(9000);
  });
  assert.equal(calls.length, count);
});

test("[AC-M1.4.F02] [C-05] stage summaries are escaped and invalid run URLs make no API request", async () => {
  respondWith(() =>
    reply(200, run({ stages: [{ ...run().stages[0], summary: "<script>unsafe</script>" }] })),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByText("<script>unsafe</script>");
  assert.equal(document.querySelector("script"), null);
  cleanup();
  respondWith(() => {
    throw new Error("invalid run must not fetch");
  });
  mount(RunScreen, { runNumber: NaN });
  await screen.findByRole("heading", { name: "Not found or no access" });
  assert.equal(calls.length, 0);
});

test("[AC-M1.4.F02] [C-05] a decided outcome does not hide cleanup's running execution status", async () => {
  respondWith(() =>
    reply(
      200,
      run({
        outcome: "test_failed",
        stages: [{ ...run().stages[0], name: "cleanup", position: 6 }],
      }),
    ),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Cleanup in progress" });
  assert.match(screen.getByRole("status").textContent, /Running.*Test failed/);
});

test("[AC-M1.7.F02] [#240] a crashed run shows Execution error with its reason", async () => {
  const [stage] = run().stages;
  respondWith(() =>
    reply(
      200,
      run({
        status: "finished",
        outcome: "execution_error",
        outcomeReason: "Worker interrupted",
        finishedAt: "2026-12-12T10:02:00.000Z",
        stages: [
          { ...stage, status: "failed", summary: "Worker interrupted" },
          { ...stage, name: "cleanup", position: 6, status: "passed", summary: null },
        ],
      }),
    ),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Build stage failed" });
  // The log panel has a status region too; the run's own is the first on the page.
  assert.match(screen.getAllByRole("status")[0].textContent, /Execution error.*Worker interrupted/);
});

test("[AC-M1.7.F02] [#240] the reason is shown only for an execution error", async () => {
  respondWith(() =>
    reply(
      200,
      run({ status: "finished", outcome: "cancelled", outcomeReason: "Cancelled by request" }),
    ),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Pipeline Run #128" });
  assert.equal(screen.queryByText("Cancelled by request"), null);
});

test("[AC-M1.4.F02] [C-05] conditional polls retain 304 data and hide it when access is revoked", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  let phase = 0;
  respondWith((_path, init) => {
    if (phase === 1) {
      assert.equal(init.headers["If-None-Match"], '"run-v1"');
      return { response: new Response(null, { status: 304 }) };
    }
    if (phase === 2)
      return reply(404, {
        status: 404,
        code: "PLATFORM_NOT_FOUND",
        detail: "Not found",
        correlationId: "test",
      });
    const result = reply(200, run());
    result.response.headers.set("ETag", '"run-v1"');
    return result;
  });
  mount(RunScreen, { runNumber: 128 });
  await screen.findByText("Compiling contracts");
  phase = 1;
  await act(async () => {
    t.mock.timers.tick(3000);
  });
  assert.ok(screen.getByText("Compiling contracts"));
  phase = 2;
  await act(async () => {
    t.mock.timers.tick(3000);
  });
  await screen.findByRole("heading", { name: "Not found or no access" });
  assert.equal(screen.queryByText("Compiling contracts"), null);
  const count = calls.length;
  await act(async () => {
    t.mock.timers.tick(9000);
  });
  assert.equal(calls.length, count);
});

test("[AC-M1.4.F02] [C-05] passed runs open the complete summary and stage selection remains available", async () => {
  respondWith(() =>
    reply(
      200,
      run({
        status: "finished",
        outcome: "passed",
        stages: [
          {
            ...run().stages[0],
            name: "checkout",
            position: 1,
            status: "passed",
            summary: "Checked out exact commit",
          },
          {
            ...run().stages[0],
            status: "passed",
            summary: "Build completed",
            isLogTruncated: true,
          },
        ],
      }),
    ),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Run summary" });
  assert.ok(screen.getByText("Checked out exact commit"));
  assert.ok(screen.getByText("Build completed"));
  assert.ok(screen.getByText("Output was truncated at the run log limit."));
  assert.equal(
    screen.getByRole("button", { name: "Summary" }).getAttribute("aria-pressed"),
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: /^Build\b/ }));
  assert.ok(screen.getByRole("heading", { name: "Build", exact: true }));
  assert.equal(screen.queryByRole("heading", { name: "Run summary" }), null);
  fireEvent.click(screen.getByRole("button", { name: "Summary" }));
  assert.ok(screen.getByRole("heading", { name: "Run summary" }));
});

test("[AC-M1.4.F02] [C-05] queued detail emphasizes waiting and summary text stays escaped", async () => {
  respondWith(() => reply(200, run({ status: "queued", stages: [] })));
  mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Waiting in queue" });
  cleanup();
  respondWith(() =>
    reply(
      200,
      run({
        status: "finished",
        outcome: "passed",
        stages: [{ ...run().stages[0], status: "passed", summary: "<img src=x onerror=alert(1)>" }],
      }),
    ),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByText("<img src=x onerror=alert(1)>");
  assert.equal(document.querySelector('img[src="x"]'), null);
});

test("[AC-M1.4.F02] [C-05] queued fixtures show a waiting heading without a selected pending stage", async () => {
  respondWith(() =>
    reply(
      200,
      run({
        status: "queued",
        stages: [
          { ...run().stages[0], name: "checkout", position: 1, status: "pending", summary: null },
        ],
      }),
    ),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Waiting in queue" });
  assert.equal(screen.queryByRole("heading", { name: "Checkout" }), null);
  assert.equal(
    screen.getByRole("button", { name: "Checkout pending" }).getAttribute("aria-pressed"),
    "false",
  );
  assert.equal(
    screen.getByRole("button", { name: "Checkout pending" }).textContent.includes("Waiting"),
    true,
  );
});

test("[AC-M1.4.F02] [C-05] finished stage timing and compact summary retain all evidence on demand", async () => {
  respondWith(() =>
    reply(
      200,
      run({
        status: "finished",
        outcome: "passed",
        stages: [
          { ...run().stages[0], status: "passed", durationMs: 72000, summary: "Build completed" },
        ],
      }),
    ),
  );
  mount(RunScreen, { runNumber: 128 });
  const summary = await screen.findByRole("region", { name: "Run summary", exact: true });
  assert.equal(
    screen.getByRole("button", { name: "Build passed" }).textContent.includes("1m 12s"),
    true,
  );
  assert.equal(within(summary).getByRole("heading", { name: "Run summary" }).tagName, "H2");
  const evidence = summary.querySelector("details");
  assert.ok(evidence);
  assert.equal(evidence.open, false);
  fireEvent.click(within(summary).getByText("Stage summaries"));
  assert.equal(evidence.open, true);
  assert.ok(within(summary).getByText("Build completed"));
  assert.ok(screen.getByRole("link", { name: "All pipeline runs" }));
});

test("[#241] a Running run can be cancelled; the dialog shows what cancelling does", async () => {
  let cancelled = false;
  respondWith((path) => {
    if (path.endsWith("/cancel")) {
      cancelled = true;
      return reply(200, run({ status: "running", outcome: null }));
    }
    return reply(200, run());
  });
  mount(RunScreen, { runNumber: 128 });
  await screen.findByText("Compiling contracts");
  fireEvent.click(screen.getByRole("button", { name: "Cancel run" }));
  await screen.findByRole("heading", { name: "Cancel this run?" });
  assert.ok(screen.getByText(/stop as soon as possible/));
  // fireEvent doesn't await the mutation's async continuation, so wrap the click in act() to
  // keep React's update on the fast path; otherwise it lands on a slow scheduler fallback (#241).
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancel" }));
  });
  await waitFor(() =>
    assert.equal(screen.queryByRole("heading", { name: "Cancel this run?" }), null),
  );
  assert.equal(cancelled, true);
  assert.equal(calls.at(-1).init.params.path.runNumber, 128);
});

test("[#241] cancelling a Queued run describes the direct outcome; Finished has no cancel button", async () => {
  respondWith(() => reply(200, run({ status: "queued", outcome: null, stages: [] })));
  mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Waiting in queue" });
  fireEvent.click(screen.getByRole("button", { name: "Cancel run" }));
  await screen.findByRole("heading", { name: "Cancel this run?" });
  assert.ok(screen.getByText(/marked Cancelled right away/));
  fireEvent.click(screen.getByRole("button", { name: "Keep running" }));
  assert.equal(screen.queryByRole("heading", { name: "Cancel this run?" }), null);
  cleanup();
  respondWith(() => reply(200, run({ status: "finished", outcome: "passed" })));
  mount(RunScreen, { runNumber: 128 });
  await screen.findByRole("heading", { name: "Run summary" });
  assert.equal(screen.queryByRole("button", { name: "Cancel run" }), null);
});

test("[#241] a 409 on cancel reports the run already finished and keeps the dialog open", async () => {
  respondWith((path) =>
    path.endsWith("/cancel")
      ? reply(409, {
          status: 409,
          code: "M1_RUN_NOT_CANCELLABLE",
          detail: "Done",
          correlationId: "t",
        })
      : reply(200, run()),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByText("Compiling contracts");
  fireEvent.click(screen.getByRole("button", { name: "Cancel run" }));
  await screen.findByRole("heading", { name: "Cancel this run?" });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Confirm cancel" }));
  });
  await screen.findByText("This run already finished.");
  assert.ok(screen.getByRole("heading", { name: "Cancel this run?" }));
});

test("[AC-M1.4.F02] a finished stage shows its stored log as text; a running one does not ask", async () => {
  respondWith((path, init) =>
    path.endsWith("/log")
      ? reply(200, { text: `<b>${init.params.query.stage}</b> done\n`, truncated: false })
      : reply(
          200,
          run({
            stages: [
              { ...run().stages[0], name: "checkout", position: 1, status: "passed" },
              { ...run().stages[0] },
            ],
          }),
        ),
  );
  mount(RunScreen, { runNumber: 128 });
  await screen.findByText("The log appears when this stage finishes.");
  assert.equal(calls.filter((call) => call.path.endsWith("/log")).length, 0);
  fireEvent.click(screen.getByRole("button", { name: "Checkout passed" }));
  const log = await screen.findByLabelText("Checkout log");
  assert.equal(log.textContent, "<b>checkout</b> done\n");
  assert.equal(log.querySelector("b"), null);
});
