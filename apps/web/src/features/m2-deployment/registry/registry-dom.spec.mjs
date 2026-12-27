import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const stubs = new URL("../../m5-platform/orgs/test-stubs.mjs", import.meta.url).href;
const apiStub = new URL("../../m5-platform/project-wizard/test-api-stub.mjs", import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link" || specifier === "next/navigation") {
      return { url: stubs, shortCircuit: true };
    }
    if (specifier === "#api/client") return { url: apiStub, shortCircuit: true };
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* try next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { RegistryListScreen, RegistryEntryScreen } = await import("#m2/registry");
const { calls, handlers } = await import("../../m5-platform/project-wizard/test-api-stub.mjs");

const { Response } = globalThis;
const reply = (status, data) => {
  const response = Response.json(data ?? {}, { status });
  return status < 400 ? { data, response } : { error: data, response };
};

const PROJECT_ID = "019ae000-0000-7000-8000-000000000301";
const ENTRY_ID = "019ae000-0000-7000-8000-000000000a01";
const ADDRESS = "0x3f2a000000000000000000000000000000009c1d";

const baseItem = {
  id: ENTRY_ID,
  projectId: PROJECT_ID,
  deploymentId: "019ae000-0000-7000-8000-000000000e01",
  runId: "019ae000-0000-7000-8000-000000000701",
  artifactId: "019ae000-0000-7000-8000-000000000801",
  environmentId: "019ae000-0000-7000-8000-000000000f01",
  network: "sepolia",
  chainId: "11155111",
  contractName: "Escrow",
  version: 1,
  address: ADDRESS,
  status: "active",
  registeredAt: "2026-10-26T14:32:00.000Z",
  linkedRelease: { runNumber: 128, commitSha: "a3f9c2e111111111111111111111111111111111" },
  watcher: { kind: "state", state: "lagging", pauseReason: null },
};

function mount(node) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(createElement(QueryClientProvider, { client }, node));
}

afterEach(() => {
  cleanup();
  calls.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
});

test("[AC-#244] registry list shows entries with vN version, address link, status and linked release", async () => {
  handlers["GET /api/v1/projects/{projectId}/registry"] = (init) => {
    const cursor = init?.params?.query?.cursor;
    if (cursor === "c1") {
      return reply(200, {
        items: [{ ...baseItem, id: "019ae000-0000-7000-8000-000000000a02", contractName: "Token" }],
        nextCursor: null,
      });
    }
    return reply(200, { items: [baseItem], nextCursor: "c1" });
  };
  const user = userEvent.setup();
  mount(createElement(RegistryListScreen, { orgSlug: "chainops-team", projectId: PROJECT_ID }));

  await screen.findByRole("heading", { name: "Contract Registry" });
  assert.ok(screen.getByRole("link", { name: "Escrow" }));
  assert.ok(screen.getByText("v1"));
  assert.ok(screen.getByRole("link", { name: "0x3f2a...9c1d" }));
  assert.ok(screen.getByText("Sepolia"));
  assert.ok(screen.getByText("Active"));
  assert.ok(screen.getByText("a3f9c2e · #128"));
  assert.ok(screen.getByText("Lagging"));

  await user.click(screen.getByRole("button", { name: "Load more" }));
  await screen.findByRole("link", { name: "Token" });
  assert.equal(screen.queryByRole("button", { name: "Load more" }), null);
});

test("[AC-#244] a failed Load more keeps the list and says so", async () => {
  handlers["GET /api/v1/projects/{projectId}/registry"] = (init) =>
    init?.params?.query?.cursor
      ? reply(404, { code: "PLATFORM_NOT_FOUND", status: 404 })
      : reply(200, { items: [baseItem], nextCursor: "c1" });
  const user = userEvent.setup();
  mount(createElement(RegistryListScreen, { orgSlug: "chainops-team", projectId: PROJECT_ID }));

  await user.click(await screen.findByRole("button", { name: "Load more" }));
  await screen.findByRole("alert");
  assert.ok(screen.getByRole("link", { name: "Escrow" }));
});

test("[AC-#244] registry list shows empty state when no entries exist", async () => {
  handlers["GET /api/v1/projects/{projectId}/registry"] = () =>
    reply(200, { items: [], nextCursor: null });
  mount(createElement(RegistryListScreen, { orgSlug: "chainops-team", projectId: PROJECT_ID }));
  await screen.findByRole("heading", { name: "No contracts in registry" });
});

test("[AC-#244] contract page shows overview metadata and ABI tab, and handles unavailable ABI", async () => {
  handlers["GET /api/v1/projects/{projectId}/registry/{entryId}"] = () =>
    reply(200, {
      ...baseItem,
      txHash: `0x${"1".repeat(64)}`,
      deployBlockNumber: "7842311",
      deployBlockHash: `0x${"b".repeat(64)}`,
      confirmedAt: "2026-10-26T14:31:00.000Z",
      supersededByEntryId: null,
      supersededAt: null,
      resetDetectedAt: null,
      abi: [{ type: "function", name: "release", inputs: [], outputs: [] }],
      compilerVersion: "0.8.28",
    });

  const user = userEvent.setup();
  mount(
    createElement(RegistryEntryScreen, {
      orgSlug: "chainops-team",
      projectId: PROJECT_ID,
      entryId: ENTRY_ID,
    }),
  );

  await screen.findByRole("heading", { level: 1, name: "Escrow v1" });
  assert.ok(screen.getByText(ADDRESS));
  assert.ok(screen.getByText("11155111"));
  assert.ok(screen.getByText("7842311"));
  const confirmedTime = globalThis.document.querySelector(
    'time[datetime="2026-10-26T14:31:00.000Z"]',
  );
  assert.ok(confirmedTime);
  assert.match(confirmedTime.textContent, /GMT/);
  assert.ok(screen.getByText("0.8.28"));

  await user.click(screen.getByRole("tab", { name: "ABI" }));
  await screen.findByRole("heading", { name: "Contract ABI" });
  assert.ok(screen.getByText(/"name": "release"/));

  cleanup();
  handlers["GET /api/v1/projects/{projectId}/registry/{entryId}"] = () =>
    reply(200, {
      ...baseItem,
      txHash: `0x${"1".repeat(64)}`,
      deployBlockNumber: "7842311",
      deployBlockHash: `0x${"b".repeat(64)}`,
      confirmedAt: "2026-10-26T14:31:00.000Z",
      supersededByEntryId: null,
      supersededAt: null,
      resetDetectedAt: null,
      abi: null,
      compilerVersion: null,
    });
  mount(
    createElement(RegistryEntryScreen, {
      orgSlug: "chainops-team",
      projectId: PROJECT_ID,
      entryId: ENTRY_ID,
    }),
  );
  await screen.findByRole("heading", { level: 1, name: "Escrow v1" });
  await user.click(screen.getByRole("tab", { name: "ABI" }));
  await screen.findByText("ABI is unavailable for this contract.");
});

const detailOf = (item) => ({
  ...item,
  txHash: `0x${"1".repeat(64)}`,
  deployBlockNumber: "7842311",
  deployBlockHash: `0x${"b".repeat(64)}`,
  confirmedAt: "2026-10-26T14:31:00.000Z",
  supersededByEntryId: null,
  supersededAt: null,
  resetDetectedAt: null,
  abi: null,
  compilerVersion: null,
});

test("[AC-#283] sorting the registry list by name and date reorders rows", async () => {
  const token = {
    ...baseItem,
    id: "019ae000-0000-7000-8000-000000000a02",
    contractName: "Token",
    registeredAt: "2026-10-27T10:00:00.000Z",
  };
  handlers["GET /api/v1/projects/{projectId}/registry"] = () =>
    reply(200, { items: [token, baseItem], nextCursor: null });
  const user = userEvent.setup();
  mount(createElement(RegistryListScreen, { orgSlug: "chainops-team", projectId: PROJECT_ID }));
  await screen.findByRole("heading", { name: "Contract Registry" });
  const names = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map((r) => r.querySelector("a").textContent);
  assert.deepEqual(names(), ["Token", "Escrow"]);
  await user.selectOptions(screen.getByLabelText("Sort by"), "name_asc");
  assert.deepEqual(names(), ["Escrow", "Token"]);
  await user.selectOptions(screen.getByLabelText("Sort by"), "oldest");
  assert.deepEqual(names(), ["Escrow", "Token"]);
});

test("[AC-#283] a reset entry is greyed with a Redeploy link", async () => {
  handlers["GET /api/v1/projects/{projectId}/registry"] = () =>
    reply(200, { items: [{ ...baseItem, status: "local_network_reset" }], nextCursor: null });
  mount(createElement(RegistryListScreen, { orgSlug: "chainops-team", projectId: PROJECT_ID }));
  await screen.findByRole("heading", { name: "Contract Registry" });
  assert.ok(screen.getByRole("link", { name: "Redeploy" }));
  assert.ok(screen.getByRole("columnheader", { name: "Monitoring" }));
});

test("[AC-#283] contract page lists every version of the contract and marks the newest", async () => {
  const v2 = {
    ...baseItem,
    id: "019ae000-0000-7000-8000-000000000a02",
    version: 2,
    registeredAt: "2026-10-27T10:00:00.000Z",
  };
  const v1 = { ...baseItem, status: "superseded" };
  const other = { ...baseItem, id: "019ae000-0000-7000-8000-000000000a03", contractName: "Token" };
  handlers["GET /api/v1/projects/{projectId}/registry"] = () =>
    reply(200, { items: [v2, v1, other], nextCursor: null });
  handlers["GET /api/v1/projects/{projectId}/registry/{entryId}"] = () => reply(200, detailOf(v2));
  const user = userEvent.setup();
  mount(
    createElement(RegistryEntryScreen, {
      orgSlug: "chainops-team",
      projectId: PROJECT_ID,
      entryId: v2.id,
    }),
  );
  await screen.findByRole("heading", { level: 1, name: "Escrow v2" });

  assert.equal(calls.filter((c) => c.path === "/api/v1/projects/{projectId}/registry").length, 0);
  await user.click(screen.getByRole("tab", { name: "Versions" }));
  await screen.findByRole("heading", { name: "Version history" });
  const rows = await screen.findAllByRole("row");
  assert.equal(rows.length, 3);
  assert.match(rows[1].textContent, /v2Latest/);
  assert.match(rows[2].textContent, /v1.*Superseded/);
  assert.equal(screen.queryByRole("link", { name: "Token" }), null);

  await user.click(screen.getByRole("tab", { name: "Activity" }));
  assert.ok(screen.getByRole("heading", { name: "Contract activity" }));
});
