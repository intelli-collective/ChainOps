// Click-level tests for the People page's members, role menu and dialogs (#150) in jsdom. The
// HTTP boundary (`#api/client`) is a recording stub; everything above it is the real screen. Run
// with `node --import ../../../components/register-test-modules.mjs --test` (see package.json).
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, configure, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const apiStub = new URL("./test-api-stub.mjs", import.meta.url).href;
const nextStub = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "#api/client") return { url: apiStub, shortCircuit: true };
    if (specifier === "next/link" || specifier === "next/navigation") {
      return { url: nextStub, shortCircuit: true };
    }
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

const { PeopleScreen } = await import("#m5/people");
const { calls, handlers } = await import("./test-api-stub.mjs");
const { pushes } = await import("./test-stubs.mjs");
const { Response } = globalThis;

// The first render waits for two requests and can pass 1 s on a loaded CI runner.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no modal dialogs.
const dialogElement = globalThis.window.HTMLDialogElement.prototype;
dialogElement.showModal ??= function () {
  this.open = true;
};
dialogElement.close ??= function () {
  this.open = false;
};

const GET_ORGS = "GET /api/v1/orgs";
const GET_MEMBERS = "GET /api/v1/orgs/{slug}/members";
const GET_INVITATIONS = "GET /api/v1/orgs/{slug}/invitations";
const SET_ROLE = "POST /api/v1/orgs/{slug}/members/{userId}/set-role";
const REMOVE = "DELETE /api/v1/orgs/{slug}/members/{userId}";
const LEAVE = "POST /api/v1/orgs/{slug}/leave";

const reply = (status, data) => {
  if (status === 204) return { response: new Response(null, { status }) };
  const response = Response.json(data ?? {}, { status });
  return status < 400 ? { data, response } : { error: data, response };
};
const person = (userId, name, role, self = false) => ({
  userId,
  name,
  email: `${userId}@example.test`,
  role,
  joinedAt: "2026-10-01T10:00:00.000Z",
  self,
  projects: [],
});

/** The signed-in user has `viewer` role; the list holds an Owner, the viewer and Daniel. */
function serve(viewer) {
  handlers[GET_ORGS] = () =>
    reply(200, {
      items: [{ id: "o1", name: "Acme", slug: "acme", teamSize: "just-me", role: viewer }],
    });
  handlers[GET_INVITATIONS] = () => reply(200, { items: [] });
  const items = [
    person("raj", "Raj Kapoor", "owner", viewer === "owner"),
    ...(viewer === "owner" ? [] : [person("me", "Alex Morgan", viewer, true)]),
    person("daniel", "Daniel Smith", "member"),
  ];
  handlers[GET_MEMBERS] = () =>
    reply(200, { items, nextCursor: null, roleCounts: { owner: 1, admin: 1, member: 1 } });
}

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
      createElement(PeopleScreen, { orgSlug: "acme" }),
    ),
  );
  return userEvent.setup();
}

const sent = (key) => calls.filter((call) => `${call.method} ${call.path}` === key);

beforeEach(() => {
  calls.length = 0;
  pushes.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
});
afterEach(cleanup);

test("[#150] the role menu sends the new role and says what changed", async () => {
  serve("admin");
  handlers[SET_ROLE] = () => reply(204);
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Manage Daniel Smith" }));
  const dialog = screen.getByRole("dialog", { name: "Manage Daniel Smith" });
  const save = within(dialog).getByRole("button", { name: "Save role" });
  assert.equal(save.disabled, true);
  await user.selectOptions(within(dialog).getByLabelText(/Organization role/), "admin");
  await user.click(save);
  await screen.findByText("Daniel Smith is now an Admin.");
  assert.deepEqual(sent(SET_ROLE)[0].init, {
    params: { path: { slug: "acme", userId: "daniel" } },
    body: { role: "admin" },
  });
  assert.equal(screen.queryByRole("dialog"), null);
});

test("[#150] removing asks first, then removes", async () => {
  serve("owner");
  handlers[REMOVE] = () => reply(204);
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Manage Daniel Smith" }));
  await user.click(screen.getByRole("button", { name: "Remove from organization" }));
  const dialog = screen.getByRole("dialog", { name: "Remove Daniel Smith?" });
  assert.match(dialog.textContent, /loses access to Acme and all of its projects/);
  assert.equal(sent(REMOVE).length, 0);
  await user.click(within(dialog).getByRole("button", { name: "Remove member" }));
  await screen.findByText("Daniel Smith was removed.");
  assert.deepEqual(sent(REMOVE)[0].init, {
    params: { path: { slug: "acme", userId: "daniel" } },
  });
});

test("[#150] a sole-PM refusal stays in the dialog with the server's words", async () => {
  serve("owner");
  handlers[REMOVE] = () =>
    reply(409, {
      status: 409,
      code: "M5_SOLE_PM",
      detail: "Daniel Smith is the only PM of ChainVault. Assign another PM first.",
      correlationId: "c1",
    });
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Manage Daniel Smith" }));
  await user.click(screen.getByRole("button", { name: "Remove from organization" }));
  await user.click(screen.getByRole("button", { name: "Remove member" }));
  await screen.findByText(/only PM of ChainVault/);
  assert.ok(screen.getByRole("dialog", { name: "Remove Daniel Smith?" }));
});

test("[#150] the only PM's Remove is disabled with the reason", async () => {
  serve("owner");
  const projects = [{ projectId: "p1", name: "ChainVault", role: "pm", solePm: true }];
  handlers[GET_MEMBERS] = () =>
    reply(200, {
      items: [{ ...person("daniel", "Daniel Smith", "member"), projects }],
      nextCursor: null,
      roleCounts: { owner: 1, admin: 0, member: 1 },
    });
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Manage Daniel Smith" }));
  const remove = screen.getByRole("button", { name: "Remove from organization" });
  assert.equal(remove.disabled, true);
  assert.ok(
    screen.getByText("Daniel Smith is the only PM of ChainVault. Assign another PM first."),
  );
});

test("[#150] a refused list says why, and a Member reads shared projects only", async () => {
  serve("member");
  mount();
  assert.ok(await screen.findByRole("columnheader", { name: "Shared projects" }));
  cleanup();
  handlers[GET_MEMBERS] = () =>
    reply(404, {
      status: 404,
      code: "PLATFORM_NOT_FOUND",
      detail: "Not found, or you don't have access.",
      correlationId: "c-404",
    });
  mount();
  await screen.findByRole("heading", { name: /Not found or no access/ });
  assert.equal(screen.queryByText("Members could not be loaded"), null);
});

test("[#150] leaving asks first, then goes away from the organization", async () => {
  serve("member");
  handlers[LEAVE] = () => reply(204);
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Leave" }));
  const dialog = screen.getByRole("dialog", { name: "Leave Acme?" });
  await user.click(within(dialog).getByRole("button", { name: "Leave organization" }));
  await waitFor(() => assert.deepEqual(pushes, ["/orgs/new"]));
});

test("[#150] the Owner sees Leave disabled with the reason; a Member sees no Manage", async () => {
  serve("owner");
  mount();
  const leave = await screen.findByRole("button", { name: "Leave" });
  assert.equal(leave.disabled, true);
  assert.ok(screen.getByText("Transfer ownership before leaving."));
  cleanup();
  serve("member");
  mount();
  await screen.findByText("Daniel Smith");
  assert.equal(screen.queryByRole("button", { name: /^Manage / }), null);
});
