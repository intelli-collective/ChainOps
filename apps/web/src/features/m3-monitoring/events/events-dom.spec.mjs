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
const { EventsScreen, EventScreen } = await import("./events-screen.tsx");
const { eventsToCsv } = await import("./events.ts");
const { respondWith, reply, calls } = await import("../watchers/test-stubs.mjs");
const { document } = globalThis;
Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
const clients = [];
const scope = { orgSlug: "chainops-team", projectId: "019ae000-0000-7000-8000-000000000301" };
const row = {
  id: "019ae000-0000-7000-8000-000000060001",
  watcherId: "019ae000-0000-7000-8000-000000000b01",
  registryEntryId: "019ae000-0000-7000-8000-000000000a01",
  contractName: "Escrow",
  contractAddress: `0x${"12".repeat(20)}`,
  chainId: "31337",
  eventName: "Released",
  eventSignature: "Released(uint256)",
  txHash: `0x${"ab".repeat(32)}`,
  blockNumber: "9007199254740993",
  blockHash: `0x${"cd".repeat(32)}`,
  logIndex: "0",
  transactionIndex: "1",
  blockTime: "2026-12-18T10:00:00.000Z",
  isInvalidated: false,
  invalidatedAt: null,
};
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
test("[AC-M3.2.F01-01] event rows preserve block integers and navigate to the selected event", async () => {
  respondWith(() => reply(200, { items: [row], nextCursor: "next" }));
  mount(EventsScreen);
  await screen.findByText(row.blockNumber);
  assert.equal(
    screen.getByRole("link", { name: /View Released event/ }).getAttribute("href"),
    `/orgs/${scope.orgSlug}/projects/${scope.projectId}/monitoring/events/${row.id}`,
  );
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("Page 2");
  assert.equal(calls.at(-1).init.params.query.cursor, "next");
});
test("[AC-M3.2.F01-01] current-page filters and Live toggle are functional", async () => {
  respondWith(() => reply(200, { items: [row], nextCursor: null }));
  mount(EventsScreen);
  await screen.findByText(row.blockNumber);
  fireEvent.change(screen.getByLabelText("Search this page"), { target: { value: "absent" } });
  assert.ok(screen.getByText("No events match these filters"));
  fireEvent.click(screen.getByRole("button", { name: "● Live" }));
  assert.equal(
    screen.getByRole("button", { name: "Live off" }).getAttribute("aria-pressed"),
    "false",
  );
});
test("[#566] event range fields interpret browser-local time and retain UTC CSV evidence", async () => {
  respondWith(() => reply(200, { items: [row], nextCursor: null }));
  mount(EventsScreen);
  await screen.findByText(row.blockNumber);
  const inputAt = (milliseconds) => {
    const date = new Date(milliseconds);
    return new Date(milliseconds - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  };
  const from = screen.getByLabelText("From (local time)");
  fireEvent.change(from, { target: { value: inputAt(Date.parse(row.blockTime) + 60_000) } });
  assert.ok(screen.getByText("No events match these filters"));
  fireEvent.change(from, { target: { value: inputAt(Date.parse(row.blockTime) - 60_000) } });
  assert.ok(screen.getByText(row.blockNumber));
  assert.match(eventsToCsv([row]), /2026-12-18 10:00:00 UTC/);
});
test("[AC-M3.2.F01-01] paging keeps an unavailable selected contract filter visible", async () => {
  respondWith((_path, init) =>
    reply(200, {
      items: init.params.query.cursor
        ? [{ ...row, watcherId: "019ae000-0000-7000-8000-000000000b02", contractName: "Vault" }]
        : [row],
      nextCursor: init.params.query.cursor ? null : "next",
    }),
  );
  mount(EventsScreen);
  await screen.findByText(row.blockNumber);
  fireEvent.change(screen.getByLabelText("Contract on this page"), {
    target: { value: row.watcherId },
  });
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByRole("option", { name: "Selected contract (absent from this page)" });
  assert.equal(screen.getByLabelText("Contract on this page").value, row.watcherId);
  fireEvent.change(screen.getByLabelText("Contract on this page"), { target: { value: "" } });
  await screen.findByRole("link", { name: "Vault" });
});
test("[AC-M3.2.F01-01] detail shows raw evidence, ABI, exact parameters and invalidation", async () => {
  respondWith(() =>
    reply(200, {
      ...row,
      isInvalidated: true,
      invalidatedAt: row.blockTime,
      decodedParameters: {
        amount: "1267650600228229401496703205376",
        note: "<script>alert(1)</script>",
      },
      rawLog: { data: "0x1234" },
      abi: [{ type: "event", name: "Released" }],
      runId: "run",
      runNumber: 128,
      commitSha: "1".repeat(40),
      previousId: null,
      nextId: null,
    }),
  );
  mount(EventScreen, { eventId: row.id });
  await screen.findByText("1267650600228229401496703205376");
  assert.ok(screen.getByText(/Invalidated by a chain reorganization/));
  assert.ok(screen.getByText("<script>alert(1)</script>"));
  assert.equal(document.querySelector("script"), null);
  assert.match(screen.getByRole("tabpanel", { name: "Raw Log" }).textContent, /0x1234/);
  fireEvent.click(screen.getByRole("tab", { name: "ABI" }));
  assert.match(screen.getByRole("tabpanel", { name: "ABI" }).textContent, /Released/);
});
test("[#277] Export CSV is disabled with no matching rows and downloads the filtered rows otherwise", async () => {
  respondWith(() => reply(200, { items: [row], nextCursor: null }));
  mount(EventsScreen);
  await screen.findByText(row.blockNumber);
  const exportButton = screen.getByRole("button", { name: "Export CSV" });
  assert.equal(exportButton.disabled, false);
  let downloaded;
  const originalClick = globalThis.window.HTMLAnchorElement.prototype.click;
  globalThis.window.HTMLAnchorElement.prototype.click = function click() {
    downloaded = { href: this.href, download: this.download };
  };
  try {
    fireEvent.click(exportButton);
  } finally {
    globalThis.window.HTMLAnchorElement.prototype.click = originalClick;
  }
  assert.match(downloaded.href, /^blob:/);
  assert.equal(downloaded.download, `events-${scope.projectId}.csv`);
  fireEvent.change(screen.getByLabelText("Search this page"), { target: { value: "absent" } });
  assert.ok(screen.getByText("No events match these filters"));
  assert.equal(screen.getByRole("button", { name: "Export CSV" }).disabled, true);
});
test("[#277] exported CSV cells are quoted and formula-prefixed cells are escaped", async () => {
  const dangerousRow = { ...row, contractName: '=cmd|"calc"' };
  respondWith(() => reply(200, { items: [dangerousRow], nextCursor: null }));
  mount(EventsScreen);
  await screen.findByText(row.blockNumber);
  let csvContent;
  const OriginalBlob = globalThis.Blob;
  globalThis.Blob = class extends OriginalBlob {
    constructor(parts, options) {
      super(parts, options);
      csvContent = parts[0];
    }
  };
  const originalClick = globalThis.window.HTMLAnchorElement.prototype.click;
  globalThis.window.HTMLAnchorElement.prototype.click = function click() {};
  try {
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
  } finally {
    globalThis.window.HTMLAnchorElement.prototype.click = originalClick;
    globalThis.Blob = OriginalBlob;
  }
  assert.equal(csvContent, eventsToCsv([dangerousRow]));
  assert.match(csvContent, /"'=cmd\|""calc"""/);
});
test("[AC-M3.2.F01-01] access denial never exposes fixture rows", async () => {
  respondWith(() =>
    reply(404, {
      code: "PLATFORM_NOT_FOUND",
      title: "Not found",
      status: 404,
      detail: "Not found, or you don't have access.",
    }),
  );
  mount(EventScreen, { eventId: row.id });
  await screen.findByText(/Not found, or you don't have access/);
  assert.equal(screen.queryByText(row.blockNumber), null);
});
