// Click-level tests for the Integrations and setup screens (M1.1.F01) in jsdom. The HTTP boundary
// (`#api/client`) and the browser boundary (`./browser`) are stubs; everything else is real.
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement, StrictMode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const at = (path) => new URL(path, import.meta.url).href;
const replaced = {
  "next/link": at("../../m5-platform/orgs/test-stubs.mjs"),
  "next/navigation": at("../../m5-platform/orgs/test-stubs.mjs"),
  "next/image": at("../../m5-platform/auth/test-image-stub.mjs"),
  "#api/client": at("../../m5-platform/project-wizard/test-api-stub.mjs"),
  "./browser": at("./test-stubs.mjs"),
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (replaced[specifier]) return { url: replaced[specifier], shortCircuit: true };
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

const { IntegrationsScreen, SetupScreen } = await import("#m1/github");
const { calls, handlers } = await import("../../m5-platform/project-wizard/test-api-stub.mjs");
const { pushes } = await import("../../m5-platform/orgs/test-stubs.mjs");
const { visits, manifests, stored } = await import("./test-stubs.mjs");

const { Response, window } = globalThis;
const reply = (status, data) => {
  const response = Response.json(data, { status });
  return status < 400 ? { data, response } : { error: data, response };
};
const problem = (status, code) =>
  reply(status, { status, code, detail: "server text", correlationId: "c-1" });

const STATUS = "/api/v1/orgs/{orgId}/github/installation";
const START = "/api/v1/orgs/{orgId}/github/install/start";
const CALLBACK = "/api/v1/orgs/{orgId}/github/install/callback";
const MANAGE_URL = "https://github.com/organizations/acme/settings/installations/7";
const AUTHORIZE_URL = "https://github.com/login/oauth/authorize?client_id=Iv1.test&state=s1";
const INSTALL_URL = "https://github.com/apps/chainops-test/installations/new?state=s2";
const posts = (path) => calls.filter((c) => c.method === "POST" && c.path === path);

function mount(element) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  render(createElement(StrictMode, null, createElement(QueryClientProvider, { client }, element)));
}

function integrations(connection) {
  handlers["GET /api/v1/orgs"] = () =>
    reply(200, {
      items: [{ id: "o1", name: "Acme", slug: "acme", teamSize: "just-me", role: "owner" }],
    });
  handlers[`GET ${STATUS}`] = () =>
    reply(200, {
      status: "connected",
      accountLogin: "acme-gh",
      liveAccess: "granted",
      grantedRepositoryCount: 4,
      manageUrl: MANAGE_URL,
      canManage: true,
      ...connection,
    });
  mount(createElement(IntegrationsScreen, { orgSlug: "acme" }));
}
const NOT_CONNECTED = {
  status: "not_connected",
  accountLogin: null,
  liveAccess: null,
  grantedRepositoryCount: null,
  manageUrl: null,
};

after(() => window.close());
afterEach(() => {
  cleanup();
  calls.length = pushes.length = visits.length = manifests.length = 0;
  stored.install = stored.setup = null;
  for (const key of Object.keys(handlers)) delete handlers[key];
});

test("[AC-M1.1.F01] a connected organization shows Connected with the GitHub account", async () => {
  integrations();
  await screen.findByText("Connected");
  assert.ok(screen.getByText("acme-gh · 4 repositories granted"));
  assert.equal(screen.getByRole("link", { name: /Manage on GitHub/ }).href, MANAGE_URL);
  assert.equal(screen.queryByRole("button", { name: /Connect GitHub/ }), null);
});

test("[AC-M1.1.F01] Connect remembers the organization, then opens GitHub", async () => {
  integrations(NOT_CONNECTED);
  handlers[`POST ${START}`] = () => reply(201, { githubUrl: AUTHORIZE_URL });
  await userEvent.setup().click(await screen.findByRole("button", { name: /Connect GitHub/ }));
  await waitFor(() => assert.deepEqual(visits, [AUTHORIZE_URL]));
  assert.equal(posts(START)[0].init.params.path.orgId, "o1");
  assert.deepEqual(stored.install, { state: "s1", orgId: "o1", orgSlug: "acme" });
});

test("[AC-M1.1.F01] coming back from GitHub with Back enables Connect again", async () => {
  integrations(NOT_CONNECTED);
  handlers[`POST ${START}`] = () => reply(201, { githubUrl: AUTHORIZE_URL });
  await userEvent.setup().click(await screen.findByRole("button", { name: /Connect GitHub/ }));
  await waitFor(() => assert.deepEqual(visits, [AUTHORIZE_URL]));
  assert.equal(screen.getByRole("button", { name: /Opening GitHub/ }).disabled, true);
  const restored = new window.Event("pageshow");
  Object.defineProperty(restored, "persisted", { value: true });
  act(() => void window.dispatchEvent(restored));
  assert.equal(screen.getByRole("button", { name: /Connect GitHub/ }).disabled, false);
});

test("[AC-M1.1.F01] a member sees the state but no action", async () => {
  integrations({ ...NOT_CONNECTED, canManage: false });
  await screen.findByText("Not connected");
  assert.equal(screen.queryByRole("button"), null);
  assert.ok(screen.getByText(/Only Org Owners and Admins can connect GitHub/));
});

test("[AC-M1.1.F02] access removed on GitHub shows the problem, not Connected", async () => {
  integrations({ liveAccess: "removed", grantedRepositoryCount: null, manageUrl: null });
  await screen.findByText("GitHub access was removed");
  assert.equal(screen.queryByText("Connected"), null);
  assert.ok(screen.getByRole("button", { name: /Connect GitHub/ }));
});

test("[AC-M1.1.F02] a failed GitHub check says the state may be out of date", async () => {
  integrations({ liveAccess: "unknown", grantedRepositoryCount: null, manageUrl: null });
  await screen.findByText(/could not be checked just now/);
  assert.ok(screen.getByText("Connected"));
});

test("[AC-M1.1.F01] a refused Connect shows the message for its code and can be retried", async () => {
  integrations(NOT_CONNECTED);
  handlers[`POST ${START}`] = () => problem(409, "M1_GITHUB_NOT_CONNECTED");
  await userEvent.setup().click(await screen.findByRole("button", { name: /Connect GitHub/ }));
  await screen.findByText(/GitHub App is not set up, or some of its values are missing/);
  assert.equal(screen.getByRole("button", { name: /Connect GitHub/ }).disabled, false);
  assert.deepEqual(visits, []);
});

const RETURN = { code: "c1", state: "s1", installationId: "7", setupAction: "install" };

test("[AC-M1.1.F01] returning from GitHub links once and opens Integrations", async () => {
  stored.install = { state: "s1", orgId: "o1", orgSlug: "acme" };
  handlers[`POST ${CALLBACK}`] = () => reply(201, { outcome: "connected" });
  mount(createElement(SetupScreen, { query: RETURN }));
  await waitFor(() => assert.deepEqual(pushes, ["/orgs/acme/integrations"]));
  assert.equal(posts(CALLBACK).length, 1);
  assert.deepEqual(posts(CALLBACK)[0].init.body, { code: "c1", state: "s1", installationId: "7" });
  assert.equal(stored.install, null);
});

test("[AC-M1.1.F01] a return this tab did not start sends nothing", async () => {
  mount(createElement(SetupScreen, { query: RETURN }));
  await screen.findByText(/was not started in this browser tab/);
  assert.equal(calls.length, 0);
});

test("[AC-M1.1.F01] a refused link shows the reason and the way back", async () => {
  stored.install = { state: "s1", orgId: "o1", orgSlug: "acme" };
  handlers[`POST ${CALLBACK}`] = () => problem(409, "M1_INSTALLATION_ALREADY_LINKED");
  mount(createElement(SetupScreen, { query: RETURN }));
  await screen.findByText(/already linked to another organization/);
  assert.ok(screen.getByRole("link", { name: /Back to Integrations/ }));
  assert.deepEqual(pushes, []);
});

test("[AC-M1.1.F01] when the App is not installed, the browser goes on to the install page", async () => {
  stored.install = { state: "s1", orgId: "o1", orgSlug: "acme" };
  handlers[`POST ${CALLBACK}`] = () =>
    reply(201, { outcome: "install_required", githubUrl: INSTALL_URL });
  mount(createElement(SetupScreen, { query: { code: "c1", state: "s1" } }));
  await waitFor(() => assert.deepEqual(visits, [INSTALL_URL]));
  assert.deepEqual(posts(CALLBACK)[0].init.body, { code: "c1", state: "s1" });
  assert.deepEqual(stored.install, { state: "s2", orgId: "o1", orgSlug: "acme" });
});

test("[AC-M1.1.F01] with several accounts the user chooses one and authorizes again", async () => {
  stored.install = { state: "s0", orgId: "o1", orgSlug: "acme" };
  handlers[`POST ${CALLBACK}`] = () =>
    reply(201, {
      outcome: "choose",
      installations: [
        { githubInstallationId: "7", accountLogin: "acme-gh" },
        { githubInstallationId: "9", accountLogin: "other-gh" },
      ],
    });
  handlers[`POST ${START}`] = () => reply(201, { githubUrl: AUTHORIZE_URL });
  mount(createElement(SetupScreen, { query: { code: "c1", state: "s0" } }));
  await userEvent.setup().click(await screen.findByRole("button", { name: "other-gh" }));
  await waitFor(() => assert.deepEqual(visits, [AUTHORIZE_URL]));
  assert.deepEqual(stored.install, {
    state: "s1",
    orgId: "o1",
    orgSlug: "acme",
    installationId: "9",
  });
});

test("[AC-M1.1.F01] /setup says when the App is already set up", async () => {
  handlers["GET /api/v1/setup/status"] = () => reply(200, { configured: true });
  mount(createElement(SetupScreen, { query: {} }));
  await screen.findByText(/The GitHub App is set up/);
  assert.equal(screen.queryByLabelText(/Setup token/), null);
});

test("[AC-M1.1.F01] the setup form sends the manifest to GitHub, or shows a wrong token", async () => {
  handlers["GET /api/v1/setup/status"] = () => reply(200, { configured: false });
  handlers["POST /api/v1/setup/start"] = () => problem(401, "M1_SETUP_TOKEN_INVALID");
  mount(createElement(SetupScreen, { query: {} }));
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText(/Setup token/), "<CHAINOPS_SETUP_TOKEN>");
  await user.click(screen.getByRole("button", { name: /Create GitHub App/ }));
  await screen.findByText(/Setup token missing or wrong/);
  assert.equal(manifests.length, 0);
  handlers["POST /api/v1/setup/start"] = () => reply(200, { state: "st-1" });
  await user.click(screen.getByRole("button", { name: /Create GitHub App/ }));
  await waitFor(() => assert.equal(manifests.length, 1));
  assert.equal(manifests[0].action, "https://github.com/settings/apps/new?state=st-1");
});

test("[AC-M1.1.F01] returning with a new App finishes setup once", async () => {
  handlers["POST /api/v1/setup/complete"] = () => reply(201, {});
  stored.setup = "s2";
  mount(createElement(SetupScreen, { query: { code: "c2", state: "s2" } }));
  await screen.findByText(/The GitHub App is set up/);
  assert.equal(posts("/api/v1/setup/complete").length, 1);
});

test("[AC-#180] cancelled install says it was cancelled and offers Try again", async () => {
  stored.install = { state: "s1", orgId: "o1", orgSlug: "acme" };
  mount(createElement(SetupScreen, { query: { error: "access_denied", state: "s1" } }));
  await screen.findByText(/cancelled the GitHub install/i);
  const tryAgain = screen.getByRole("link", { name: "Try again" });
  assert.equal(tryAgain.getAttribute("href"), "/orgs/acme/integrations");
});

test("[AC-#180] unmatched or failed install shows a clear message and next step", async () => {
  stored.install = { state: "s1", orgId: "o1", orgSlug: "acme" };
  mount(createElement(SetupScreen, { query: { code: "c1", state: "other" } }));
  await screen.findByText(/not started in this browser tab/i);
  assert.equal(
    screen.getByRole("link", { name: "Try again" }).getAttribute("href"),
    "/orgs/acme/integrations",
  );

  cleanup();
  stored.install = { state: "s1", orgId: "o1", orgSlug: "acme" };
  handlers[`POST ${CALLBACK}`] = () => problem(403, "M1_INSTALLATION_NOT_ACCESSIBLE");
  mount(createElement(SetupScreen, { query: { code: "c1", state: "s1", installationId: "7" } }));
  await screen.findByText(/couldn't confirm access/i);
  await screen.findByText(/Check your GitHub permissions and try again/i);
  assert.equal(
    screen.getByRole("link", { name: "Back to Integrations" }).getAttribute("href"),
    "/orgs/acme/integrations",
  );

  cleanup();
  stored.install = { state: "s1", orgId: "o1", orgSlug: "acme" };
  handlers[`POST ${CALLBACK}`] = () => problem(500, "PLATFORM_INTERNAL_ERROR");
  mount(createElement(SetupScreen, { query: { code: "c1", state: "s1", installationId: "7" } }));
  await screen.findByText(/Try again in a moment/i);
  assert.equal(screen.queryByText(/Check your GitHub permissions/i), null);
});
