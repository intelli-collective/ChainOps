import "../../../components/dom-env.mjs";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { afterEach, beforeEach, test } from "node:test";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
const at = (path) => new URL(path, import.meta.url).href;
const replaced = {
  "#api/client": at("./test-api-stub.mjs"),
  "next/link": at("../approvals/test-link.mjs"),
  "next/image": at("../../m1-pipeline/runs/test-image-stub.mjs"),
};
registerHooks({
  resolve(specifier, context, next) {
    if (replaced[specifier]) return { url: replaced[specifier], shortCircuit: true };
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const ext of [".ts", ".tsx"]) {
        try {
          return next(specifier + ext, context);
        } catch {
          /* try next */
        }
      }
    }
    return next(specifier, context);
  },
});
const { PolicyEditorScreen } = await import("./policy-editor-screen.tsx");
const { calls, handlers } = await import("./test-api-stub.mjs");
const dialog = globalThis.window.HTMLDialogElement.prototype;
dialog.showModal ??= function () {
  this.open = true;
};
dialog.close ??= function () {
  this.open = false;
};
let document;
let client;
const reply = (status, data) => ({
  response: globalThis.Response.json(data, { status }),
  ...(status < 400 ? { data } : { error: data }),
});
beforeEach(() => {
  calls.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
  document = {
    policyVersionId: "019ae000-0000-7000-8000-000000000001",
    policyVersion: 1,
    policy: {
      blockOnSeverities: ["high"],
      reviewOnSeverities: ["medium"],
      extraRules: [],
      requireHumanApproval: true,
    },
    createdAt: "2026-12-26T09:00:00.000Z",
    canEdit: true,
    canChangeHumanApproval: true,
  };
  handlers.GET = () => reply(200, document);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
const mount = () =>
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(PolicyEditorScreen, { orgSlug: "team", projectId: "project" }),
    ),
  );
const user = () => userEvent.setup({ document: globalThis.document });
async function choose(u, reevaluate) {
  const prompt = await screen.findByRole("dialog", { name: "Re-check waiting runs?" });
  await u.click(
    within(prompt).getByRole("button", {
      name: reevaluate ? "Save and re-check" : "Save without re-checking",
    }),
  );
}

for (const reevaluate of [true, false]) {
  test(`[AC-M4.3.F01-R2] saves the real draft and refreshes the policy version (recheck=${reevaluate})`, async () => {
    handlers.POST = ({ body }) => {
      document = {
        ...document,
        policyVersion: 2,
        policyVersionId: "019ae000-0000-7000-8000-000000000002",
        policy: body.policy,
      };
      return reply(200, {
        policyVersion: 2,
        policyVersionId: document.policyVersionId,
        reevaluatedRunIds: [],
        newlyBlockedRunIds: [],
      });
    };
    mount();
    const u = user();
    const save = await screen.findByRole("button", { name: "Save changes" });
    assert.equal(save.disabled, true);
    await u.click(screen.getByRole("switch", { name: "Block low findings" }));
    await u.click(save);
    assert.equal(
      calls.some((call) => call.method === "POST"),
      false,
    );
    await choose(u, reevaluate);
    await screen.findByText("Policy v2");
    const sent = calls.find((call) => call.method === "POST").init;
    assert.deepEqual(sent.body.policy.blockOnSeverities, ["high", "low"]);
    assert.equal(sent.body.basePolicyVersionId, "019ae000-0000-7000-8000-000000000001");
    assert.equal(sent.body.reevaluatePending, reevaluate);
    assert.match(sent.params.header["Idempotency-Key"], /^[0-9a-f-]{36}$/);
    assert.equal(screen.getByRole("button", { name: "Save changes" }).disabled, true);
  });
}
test("[AC-M4.3.F01-04] read-only members cannot alter any setting or submit", async () => {
  document.canEdit = false;
  document.canChangeHumanApproval = false;
  mount();
  await screen.findByText(/Read-only/);
  assert.equal(screen.queryByRole("button", { name: "Save changes" }), null);
  for (const input of screen.getAllByRole("switch")) assert.equal(input.disabled, true);
  assert.equal(calls.filter((call) => call.method === "POST").length, 0);
});
test("[#234] compilation, tests and audit are enforced; no critical severity or quorum control", async () => {
  mount();
  await screen.findByRole("heading", { name: "Release Policies" });
  for (const name of [
    "Require successful compilation",
    "Require passing tests",
    "Record configuration changes",
  ]) {
    const input = screen.getByRole("switch", { name });
    assert.equal(input.disabled, true);
    assert.equal(input.getAttribute("aria-checked"), "true");
  }
  assert.equal(screen.queryByRole("switch", { name: /critical|two approvals/i }), null);
  assert.ok(screen.getByText(/Sepolia still need a human/));
});
test("[#234] failure preserves the draft and retry reuses its request key", async () => {
  handlers.POST = () => {
    throw new Error("Network interrupted");
  };
  mount();
  const u = user();
  await u.click(await screen.findByRole("switch", { name: "Require human approval" }));
  await u.click(screen.getByRole("button", { name: "Save changes" }));
  await choose(u, true);
  await screen.findByText("Policy could not be saved");
  assert.equal(
    screen.getByRole("switch", { name: "Require human approval" }).getAttribute("aria-checked"),
    "false",
  );
  await u.click(screen.getByRole("button", { name: "Save changes" }));
  await choose(u, true);
  await waitFor(() => assert.equal(calls.filter((call) => call.method === "POST").length, 2));
  const posts = calls.filter((call) => call.method === "POST");
  assert.equal(
    posts[0].init.params.header["Idempotency-Key"],
    posts[1].init.params.header["Idempotency-Key"],
  );
});
test("[#234] cancel restores the loaded policy without writing", async () => {
  mount();
  const u = user();
  await u.click(await screen.findByRole("switch", { name: "Block low findings" }));
  await u.click(screen.getByRole("button", { name: "Cancel" }));
  assert.equal(
    screen.getByRole("switch", { name: "Block low findings" }).getAttribute("aria-checked"),
    "false",
  );
  assert.equal(calls.filter((call) => call.method === "POST").length, 0);
});

test("[#234] stale saves preserve edits until the reviewer explicitly reloads", async () => {
  handlers.POST = () =>
    reply(409, {
      status: 409,
      code: "M4_POLICY_VERSION_CONFLICT",
      detail: "The policy changed. Reload and re-apply your change.",
      correlationId: "policy-test",
    });
  mount();
  const u = user();
  await u.click(await screen.findByRole("switch", { name: "Block low findings" }));
  await u.click(screen.getByRole("button", { name: "Save changes" }));
  await choose(u, false);
  await screen.findByText("The policy changed. Reload and re-apply your change.");
  assert.equal(
    screen.getByRole("switch", { name: "Block low findings" }).getAttribute("aria-checked"),
    "true",
  );
  document = {
    ...document,
    policyVersion: 2,
    policyVersionId: "019ae000-0000-7000-8000-000000000002",
  };
  await u.click(screen.getByRole("button", { name: "Reload policy and discard changes" }));
  await screen.findByText("Policy v2");
  assert.equal(
    screen.getByRole("switch", { name: "Block low findings" }).getAttribute("aria-checked"),
    "false",
  );
});

test("[AC-M4.3.F01-R2] closing the re-check dialog preserves the draft without a write", async () => {
  mount();
  const u = user();
  await u.click(await screen.findByRole("switch", { name: "Block low findings" }));
  await u.click(screen.getByRole("button", { name: "Save Policy" }));
  const prompt = await screen.findByRole("dialog", { name: "Re-check waiting runs?" });
  await u.click(within(prompt).getByRole("button", { name: "Close dialog" }));
  assert.equal(screen.queryByRole("dialog"), null);
  assert.equal(
    calls.some((call) => call.method === "POST"),
    false,
  );
  assert.equal(
    screen.getByRole("switch", { name: "Block low findings" }).getAttribute("aria-checked"),
    "true",
  );
});

test("[#253] the pending-set conflict shows the server detail and keeps the draft and request key", async () => {
  const detail = "Runs waiting for approval changed while saving. Try saving again.";
  handlers.POST = () =>
    reply(409, {
      status: 409,
      code: "M4_POLICY_VERSION_CONFLICT",
      detail,
      correlationId: "policy-test",
    });
  mount();
  const u = user();
  await u.click(await screen.findByRole("switch", { name: "Block low findings" }));
  const save = screen.getByRole("button", { name: "Save changes" });
  await u.click(save);
  await choose(u, true);
  await screen.findByText(detail);
  assert.equal(save.disabled, false);
  await u.click(save);
  await choose(u, true);
  await waitFor(() => assert.equal(calls.filter((call) => call.method === "POST").length, 2));
  const [first, retry] = calls.filter((call) => call.method === "POST");
  assert.deepEqual(retry.init, first.init);
});
