// Click-level tests for the project Team page (#168) in jsdom. The HTTP boundary (`#api/client`)
// is a recording stub shared with the People tests; everything above it is the real screen.
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, configure, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const apiStub = new URL("../people/test-api-stub.mjs", import.meta.url).href;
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

const { TeamScreen } = await import("#m5/team");
const { calls, handlers } = await import("../people/test-api-stub.mjs");
const { Response } = globalThis;

configure({ asyncUtilTimeout: 5000 });

// jsdom has no modal dialogs.
const dialogElement = globalThis.window.HTMLDialogElement.prototype;
dialogElement.showModal ??= function () {
  this.open = true;
};
dialogElement.close ??= function () {
  this.open = false;
};

const GET_TEAM = "GET /api/v1/projects/{projectId}/members";
const GET_ACCESS = "GET /api/v1/orgs/{slug}/projects/{projectId}/permissions";
const SET_ROLE = "POST /api/v1/projects/{projectId}/members/{userId}/set-role";
const REMOVE = "DELETE /api/v1/projects/{projectId}/members/{userId}";

const reply = (status, data) => {
  if (status === 204) return { response: new Response(null, { status }) };
  const response = Response.json(data ?? {}, { status });
  return status < 400 ? { data, response } : { error: data, response };
};
const person = (userId, name, role, over = {}) => ({
  userId,
  name,
  email: `${userId}@example.test`,
  role,
  joinedAt: "2026-10-01T10:00:00.000Z",
  self: false,
  solePm: false,
  ...over,
});

/** `visibility` is what the permission list says about `project.member.manage` for the viewer. */
function serve(visibility, items) {
  handlers[GET_TEAM] = () =>
    reply(200, {
      project: { id: "p1", name: "ChainVault", lifecycle: "active" },
      items: items ?? [
        person("pm", "Alex Morgan", "pm", { self: visibility === "shown", solePm: true }),
        person("daniel", "Daniel Smith", "developer", { self: visibility !== "shown" }),
      ],
    });
  handlers[GET_ACCESS] = () =>
    reply(200, { items: [{ action: "project.member.manage", visibility, reason: null }] });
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
      createElement(TeamScreen, { orgSlug: "acme", projectId: "p1" }),
    ),
  );
  return userEvent.setup();
}

const sent = (key) => calls.filter((call) => `${call.method} ${call.path}` === key);

beforeEach(() => {
  calls.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
});
afterEach(cleanup);

test("[AC-M5.5.F03-27] lists members and roles with a summary line", async () => {
  serve("shown");
  mount();
  await screen.findByText("Daniel Smith");
  assert.ok(screen.getByRole("heading", { name: "Project team" }));
  assert.ok(screen.getByText("ChainVault · 2 members"));
  assert.ok(screen.getByText("Alex Morgan (you)"));
  assert.ok(screen.getAllByText("Project Manager").length >= 1);
  assert.ok(screen.getAllByText("Developer").length >= 1);
});

test("[AC-M5.5.F03-29] a Developer sees the list read-only, without Manage buttons", async () => {
  serve("hidden");
  mount();
  await screen.findByText("Daniel Smith (you)");
  assert.equal(screen.queryByRole("button", { name: /Manage/ }), null);
  assert.ok(screen.getByText(/Only a Project Manager can change roles/));
});

test("[AC-M5.5.F03-30] the PM changes a role and the list is read again", async () => {
  serve("shown");
  handlers[SET_ROLE] = () => reply(204);
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Manage Daniel Smith" }));
  const dialog = screen.getByRole("dialog", { name: "Manage Daniel Smith" });
  const save = within(dialog).getByRole("button", { name: "Save role" });
  assert.equal(save.disabled, true);
  await user.selectOptions(within(dialog).getByLabelText(/Project role/), "pm");
  await user.click(save);
  await screen.findByText("Daniel Smith is now Project Manager.");
  assert.deepEqual(sent(SET_ROLE)[0].init, {
    params: { path: { projectId: "p1", userId: "daniel" } },
    body: { role: "pm" },
  });
  assert.equal(screen.queryByRole("dialog"), null);
  assert.ok(sent(GET_TEAM).length >= 2);
});

test("[AC-M5.5.F03-31] the only PM can't be demoted or removed; the reason is shown", async () => {
  serve("shown", [
    person("pm", "Alex Morgan", "pm", { solePm: true }),
    person("daniel", "Daniel Smith", "developer", { self: true }),
  ]);
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Manage Alex Morgan" }));
  const dialog = screen.getByRole("dialog", { name: "Manage Alex Morgan" });
  assert.ok(within(dialog).getByText(/Alex Morgan is the only Project Manager/));
  assert.equal(within(dialog).getByRole("button", { name: "Remove from project" }).disabled, true);
  await user.selectOptions(within(dialog).getByLabelText(/Project role/), "developer");
  assert.equal(within(dialog).getByRole("button", { name: "Save role" }).disabled, true);
});

test("[AC-M5.5.F03-32] removing asks first, then removes", async () => {
  serve("shown");
  handlers[REMOVE] = () => reply(204);
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Manage Daniel Smith" }));
  await user.click(screen.getByRole("button", { name: "Remove from project" }));
  const dialog = screen.getByRole("dialog", { name: "Remove Daniel Smith?" });
  assert.equal(sent(REMOVE).length, 0);
  await user.click(within(dialog).getByRole("button", { name: "Remove member" }));
  await screen.findByText("Daniel Smith was removed from the project.");
  assert.deepEqual(sent(REMOVE)[0].init, {
    params: { path: { projectId: "p1", userId: "daniel" } },
  });
});

test("[AC-M5.5.F03-33] a refusal from the API is shown by its code, not as a load failure", async () => {
  serve("shown");
  handlers[SET_ROLE] = () =>
    reply(409, {
      type: "about:blank",
      title: "Conflict",
      status: 409,
      code: "M5_SOLE_PM",
      detail: "Assign another PM to ChainVault first.",
    });
  const user = mount();
  await user.click(await screen.findByRole("button", { name: "Manage Daniel Smith" }));
  const dialog = screen.getByRole("dialog", { name: "Manage Daniel Smith" });
  await user.selectOptions(within(dialog).getByLabelText(/Project role/), "pm");
  await user.click(within(dialog).getByRole("button", { name: "Save role" }));
  await within(dialog).findByRole("alert");
  assert.ok(screen.getByRole("dialog", { name: "Manage Daniel Smith" }));
});

test("[AC-M5.5.F03-36] an archived project shows the reason and no Manage button", async () => {
  serve("disabled");
  handlers[GET_ACCESS] = () =>
    reply(200, {
      items: [
        {
          action: "project.member.manage",
          visibility: "disabled",
          reason: {
            message: "This project is archived and read-only. Restore it to make changes.",
          },
        },
      ],
    });
  mount();
  await screen.findByText("Daniel Smith (you)");
  assert.equal(screen.queryByRole("button", { name: /Manage/ }), null);
  assert.ok(screen.getByText(/archived and read-only/));
});

test("[AC-M5.5.F03-37] the Project roles card carries the Figma copy and no invented role rules", async () => {
  serve("visible");
  mount();
  await screen.findByText("Daniel Smith (you)");
  const card = screen.getByRole("complementary", { name: "Project roles" });
  assert.ok(within(card).getByText(/Every invited member receives their own project-scoped role/));
  assert.ok(within(card).getByText("Pending ≠ Active"));
  assert.ok(within(card).getByText(/Revoked or expired invitations do not grant access/));
  assert.equal(within(card).queryByText(/approves runs/), null);
});
