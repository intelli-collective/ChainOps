// Click-level tests for the Governance tab's self-approval card (#414) in jsdom. The HTTP
// boundary (`#api/client`) is a recording stub; everything above it is the real screen. Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see package.json).
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const apiStub = new URL("./test-api-stub.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "#api/client") return { url: apiStub, shortCircuit: true };
    if (specifier.startsWith(".") && !/\.\w+$/.test(specifier)) {
      for (const extension of [".ts", ".tsx"]) {
        try {
          return nextResolve(specifier + extension, context);
        } catch {
          /* try the next extension */
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const { GovernanceScreen } = await import("#m5/governance");
const { calls, handlers } = await import("./test-api-stub.mjs");
const { Response, document } = globalThis;

const GET_SETTING = "GET /api/v1/projects/{projectId}/governance";
const GET_ACCESS = "GET /api/v1/orgs/{slug}/projects/{projectId}/permissions";
const POST_SET = "POST /api/v1/projects/{projectId}/governance/set-self-approval";

const reply = (status, data) => {
  const response = Response.json(data ?? {}, { status });
  return status < 400 ? { data, response } : { error: data, response };
};
const access = (visibility, message) => ({
  items: [
    {
      action: "project.selfApproval.edit",
      visibility,
      reason: message ? { code: "ROLE_INSUFFICIENT", message } : null,
    },
  ],
});

function mount() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(GovernanceScreen, { orgSlug: "team", projectId: "p1" }),
    ),
  );
}

beforeEach(() => {
  calls.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
});
afterEach(cleanup);

test("[AC-M5.4.G01-01] the switch shows the saved value, off by default", async () => {
  handlers[GET_SETTING] = () => reply(200, { allowSelfApproval: false });
  handlers[GET_ACCESS] = () => reply(200, access("shown"));
  mount();
  const toggle = await screen.findByRole("switch", { name: "Allow self-approval" });
  assert.equal(toggle.checked, false);
  assert.equal(toggle.disabled, false);
  // Nothing to save until the person changes it.
  assert.equal(screen.getByRole("button", { name: "Save changes" }).disabled, true);
});

test("[AC-M5.4.G01-02] the PM turns it on and saves: one POST, a success toast, and it stays on", async () => {
  handlers[GET_SETTING] = () => reply(200, { allowSelfApproval: false });
  handlers[GET_ACCESS] = () => reply(200, access("shown"));
  handlers[POST_SET] = () => reply(200, { allowSelfApproval: true });
  mount();
  const user = userEvent.setup({ document });
  const toggle = await screen.findByRole("switch", { name: "Allow self-approval" });
  await user.click(toggle);
  assert.equal(toggle.checked, true);
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await screen.findByText("Governance settings saved");
  screen.getByText("Change recorded in the audit trail.");
  const post = calls.filter((call) => call.method === "POST");
  assert.equal(post.length, 1);
  assert.deepEqual(post[0].init.params.path, { projectId: "p1" });
  assert.deepEqual(post[0].init.body, { allow: true });
  assert.equal(screen.getByRole("switch", { name: "Allow self-approval" }).checked, true);
  assert.equal(screen.getByRole("button", { name: "Save changes" }).disabled, true);
});

test("[AC-M5.4.G01-02] Cancel puts the switch back and sends nothing", async () => {
  handlers[GET_SETTING] = () => reply(200, { allowSelfApproval: false });
  handlers[GET_ACCESS] = () => reply(200, access("shown"));
  mount();
  const user = userEvent.setup({ document });
  const toggle = await screen.findByRole("switch", { name: "Allow self-approval" });
  await user.click(toggle);
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  assert.equal(toggle.checked, false);
  assert.equal(calls.filter((call) => call.method === "POST").length, 0);
});

test("[AC-M5.4.G01-05] someone who may not change it sees the switch read-only, with no Save", async () => {
  handlers[GET_SETTING] = () => reply(200, { allowSelfApproval: true });
  handlers[GET_ACCESS] = () =>
    reply(200, access("disabled", "Only the Project Manager can do this."));
  mount();
  const toggle = await screen.findByRole("switch", { name: "Allow self-approval" });
  assert.equal(toggle.checked, true);
  assert.equal(toggle.disabled, true);
  screen.getByText("Only the Project Manager can do this.");
  assert.equal(screen.queryByRole("button", { name: "Save changes" }), null);
});

test("[AC-M5.4.G01-05] a refusal from the API is shown and the switch keeps the person's choice unsaved", async () => {
  handlers[GET_SETTING] = () => reply(200, { allowSelfApproval: false });
  handlers[GET_ACCESS] = () => reply(200, access("shown"));
  handlers[POST_SET] = () =>
    reply(403, {
      type: "about:blank",
      title: "Forbidden",
      status: 403,
      code: "M5_FORBIDDEN",
      detail: "You can't change this.",
    });
  mount();
  const user = userEvent.setup({ document });
  await user.click(await screen.findByRole("switch", { name: "Allow self-approval" }));
  await user.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => assert.equal(calls.filter((call) => call.method === "POST").length, 1));
  await waitFor(() =>
    assert.equal(screen.getByRole("button", { name: "Save changes" }).disabled, false),
  );
  assert.equal(screen.getByRole("switch", { name: "Allow self-approval" }).checked, true);
  assert.equal(screen.queryByText("Governance settings saved"), null);
});

test("[AC-M5.4.G01-01] a failed load offers Try again instead of a wrong switch", async () => {
  handlers[GET_SETTING] = () => reply(500, { title: "Server error", status: 500 });
  handlers[GET_ACCESS] = () => reply(200, access("shown"));
  mount();
  await screen.findByRole("button", { name: "Try again" });
  assert.equal(screen.queryByRole("switch"), null);
});
