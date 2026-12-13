// Click-level tests for the project wizard (M5.4.F01, M1.6.F01) in jsdom. The HTTP boundary
// (`#api/client`) is a recording stub; everything above it is the real screen. Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { after, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const stubs = new URL("../orgs/test-stubs.mjs", import.meta.url).href;
const imageStub = new URL("../auth/test-image-stub.mjs", import.meta.url).href;
const apiStub = new URL("./test-api-stub.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/image") return { url: imageStub, shortCircuit: true };
    if (specifier === "next/link" || specifier === "next/navigation") {
      return { url: stubs, shortCircuit: true };
    }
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

const { ProjectWizard } = await import("#m5/project-wizard");
const { orgKeys } = await import("../orgs/use-orgs.ts");
const { wizardKeys } = await import("./use-project-wizard.ts");
const { calls, handlers } = await import("./test-api-stub.mjs");
const { pushes } = await import("../orgs/test-stubs.mjs");

const RPC_URL = "https://rpc.example.test/<RPC_KEY>";
const REPOSITORY = {
  repositoryId: "r1",
  fullName: "acme/chainvault",
  defaultBranch: "main",
  mainExists: true,
  alreadyLinkedProjectId: null,
};
const { Response, window, document } = globalThis;
const reply = (status, data) => {
  const response = Response.json(data ?? {}, { status });
  return status < 400 ? { data, response } : { error: data, response };
};

const ORG_PROJECTS = {
  organization: { id: "o1", name: "Acme", slug: "acme", teamSize: "just-me", role: "owner" },
  projects: [],
};

function mount() {
  // The background refetches after a create get the same data the screen was seeded with.
  handlers["GET /api/v1/orgs/{slug}/projects"] = () => reply(200, ORG_PROJECTS);
  handlers["GET /api/v1/orgs/{orgId}/github/repositories"] = () =>
    reply(200, { repositories: [REPOSITORY] });
  const client = new QueryClient({
    // gcTime Infinity: no cache timers, so the test process can exit.
    defaultOptions: {
      queries: { staleTime: Infinity, retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  client.setQueryData(orgKeys.projects("acme"), ORG_PROJECTS);
  client.setQueryData(wizardKeys.repositories("o1"), [REPOSITORY]);
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(ProjectWizard, { orgSlug: "acme" }),
    ),
  );
  return client;
}

/** Fill steps 1-3 and stop on the review step. */
async function reachReview(user, { rpcUrl } = {}) {
  await user.type(screen.getByLabelText(/Project name/), "ChainVault");
  await user.click(screen.getByRole("button", { name: /Continue to repository/ }));
  await user.selectOptions(screen.getByLabelText(/^Repository/), "r1");
  await user.click(screen.getByRole("button", { name: /Connect repository/ }));
  if (rpcUrl) await user.type(screen.getByLabelText(/Sepolia RPC URL/), rpcUrl);
  await user.click(screen.getByRole("button", { name: /Invite team/ }));
  await user.click(screen.getByRole("button", { name: /Continue to review/ }));
  await screen.findByText(/Ready to create ChainVault/);
}

const posts = (path) => calls.filter((c) => c.method === "POST" && c.path === path);
const CREATE = "/api/v1/orgs/{slug}/projects";
const ENVIRONMENT = "/api/v1/orgs/{orgId}/projects/{projectId}/environments";

after(() => window.close());

afterEach(() => {
  cleanup();
  calls.length = 0;
  pushes.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
});

test("[AC-M5.4.F01] a double click on Create sends one POST with one Idempotency-Key, then opens the project", async () => {
  let release;
  handlers[`POST ${CREATE}`] = () =>
    new Promise((resolve) => {
      release = () => resolve(reply(201, { projectId: "p1", firstRunNumber: 1 }));
    });
  mount();
  const user = userEvent.setup();
  await reachReview(user);
  await user.dblClick(screen.getByRole("button", { name: /Create project/ }));
  assert.equal(posts(CREATE).length, 1);
  assert.match(posts(CREATE)[0].init.params.header["Idempotency-Key"], /^[0-9a-f-]{36}$/);
  assert.equal(screen.getByRole("button", { name: /Creating/ }).disabled, true);
  release();
  await waitFor(() => assert.equal(pushes.length, 1));
  assert.equal(pushes[0], "/orgs/acme/projects/p1/build");
  assert.equal(posts(CREATE).length, 1);
  assert.equal(screen.getByRole("button", { name: /Create project/ }).disabled, true);
});

test("[AC-M5.4.F01] a retry of a failed create with an unchanged draft reuses the Idempotency-Key", async () => {
  let attempt = 0;
  handlers[`POST ${CREATE}`] = () =>
    ++attempt === 1
      ? reply(503, { code: "PLATFORM_UNAVAILABLE", title: "Unavailable", status: 503 })
      : reply(201, { projectId: "p1", firstRunNumber: 1 });
  mount();
  const user = userEvent.setup();
  await reachReview(user);
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await screen.findByRole("alert");
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await waitFor(() => assert.equal(pushes.length, 1));
  const [first, second] = posts(CREATE).map((c) => c.init.params.header["Idempotency-Key"]);
  assert.equal(posts(CREATE).length, 2);
  assert.equal(first, second);
});

test("[AC-M5.4.F01] editing the draft after a failed create renews the Idempotency-Key", async () => {
  let attempt = 0;
  handlers[`POST ${CREATE}`] = () =>
    ++attempt === 1
      ? reply(503, { code: "PLATFORM_UNAVAILABLE", title: "Unavailable", status: 503 })
      : reply(201, { projectId: "p1", firstRunNumber: 1 });
  mount();
  const user = userEvent.setup();
  await reachReview(user);
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await screen.findByRole("alert");
  await user.click(screen.getByRole("button", { name: /Back/ }));
  await user.click(screen.getByRole("button", { name: /Back/ }));
  await user.type(screen.getByLabelText(/Install command/), " --ignore-scripts");
  await user.click(screen.getByRole("button", { name: /Invite team/ }));
  await user.click(screen.getByRole("button", { name: /Continue to review/ }));
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await waitFor(() => assert.equal(pushes.length, 1));
  const [first, second] = posts(CREATE).map((c) => c.init.params.header["Idempotency-Key"]);
  assert.equal(posts(CREATE).length, 2);
  assert.notEqual(first, second);
  assert.match(posts(CREATE)[1].init.body.pipelineConfig.installCommand, /--ignore-scripts$/);
});

test("[AC-M5.4.F01] a successful create invalidates the repository list and keeps no draft in the mutation cache", async () => {
  handlers[`POST ${CREATE}`] = () => reply(201, { projectId: "p1", firstRunNumber: 1 });
  handlers[`POST ${ENVIRONMENT}`] = () => reply(201, {});
  const client = mount();
  const user = userEvent.setup();
  await reachReview(user, { rpcUrl: RPC_URL });
  const listCalls = () =>
    calls.filter(
      (c) => c.method === "GET" && c.path === "/api/v1/orgs/{orgId}/github/repositories",
    );
  assert.equal(listCalls().length, 0);
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await waitFor(() => assert.equal(pushes.length, 1));
  await waitFor(() => assert.equal(listCalls().length, 1));
  // The draft, with the RPC URL, must not outlive the request in React Query's cache.
  await waitFor(() => assert.equal(client.getMutationCache().getAll().length, 0));
});

test("[AC-M5.4.F01] a refused pipeline field sends the user back to the pipeline step with the message", async () => {
  handlers[`POST ${CREATE}`] = () =>
    reply(400, {
      code: "PLATFORM_VALIDATION_FAILED",
      title: "Invalid",
      status: 400,
      errors: [
        {
          path: "pipelineConfig.installCommand",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "Install command is not allowed.",
        },
      ],
    });
  mount();
  const user = userEvent.setup();
  await reachReview(user);
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await screen.findByText("Install command is not allowed.");
  assert.ok(screen.getByLabelText(/Install command/));
  assert.equal(pushes.length, 0);
});

test("[AC-M1.6.F01] the RPC URL goes to the environment route after the project and is never in the create body", async () => {
  handlers[`POST ${CREATE}`] = () => reply(201, { projectId: "p1", firstRunNumber: 1 });
  handlers[`POST ${ENVIRONMENT}`] = () => reply(201, {});
  mount();
  const user = userEvent.setup();
  await reachReview(user, { rpcUrl: RPC_URL });
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await waitFor(() => assert.equal(pushes.length, 1));
  assert.equal(JSON.stringify(posts(CREATE)[0].init.body).includes("rpc.example.test"), false);
  assert.equal(posts(ENVIRONMENT)[0].init.body.rpcUrl, RPC_URL);
  assert.equal(posts(ENVIRONMENT)[0].init.params.path.projectId, "p1");
});

test("[AC-M1.6.F01] a failed environment call keeps the project, offers the environments page and does not show the URL", async () => {
  handlers[`POST ${CREATE}`] = () => reply(201, { projectId: "p1", firstRunNumber: 1 });
  handlers[`POST ${ENVIRONMENT}`] = () =>
    reply(409, { code: "M1_ENVIRONMENT_NAME_TAKEN", title: "Name taken", status: 409 });
  mount();
  const user = userEvent.setup();
  await reachReview(user, { rpcUrl: RPC_URL });
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await screen.findByText("Project created");
  assert.equal(pushes.length, 0);
  assert.match(
    screen.getByRole("link", { name: /Add the environment/ }).getAttribute("href"),
    /p1/,
  );
  assert.equal(document.body.textContent.includes("rpc.example.test"), false);
  assert.equal(posts(CREATE).length, 1);
});

test("[AC-M5.4.F01] Continue on the repository step without a repository stays there and sends nothing", async () => {
  mount();
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Project name/), "ChainVault");
  await user.click(screen.getByRole("button", { name: /Continue to repository/ }));
  assert.equal(screen.queryByText("Choose a repository."), null);
  await user.click(screen.getByRole("button", { name: /Connect repository/ }));
  assert.ok(screen.getByText("Choose a repository."));
  assert.ok(screen.getByRole("button", { name: /Connect repository/ }));
  assert.equal(calls.filter((c) => c.method === "POST").length, 0);
});

test("[#156] a repository linked by someone else sends the user back with the list read again", async () => {
  handlers[`POST ${CREATE}`] = () =>
    reply(409, {
      code: "M1_REPOSITORY_ALREADY_LINKED",
      detail: "This repository is already linked to another project.",
      status: 409,
    });
  mount();
  const user = userEvent.setup();
  await reachReview(user);
  handlers["GET /api/v1/orgs/{orgId}/github/repositories"] = () =>
    reply(200, { repositories: [{ ...REPOSITORY, alreadyLinkedProjectId: "p9" }] });
  await user.click(screen.getByRole("button", { name: /Create project/ }));
  await screen.findByText(/already linked to another project\. Choose another one/);
  const option = await screen.findByRole("option", { name: /Already linked to a project/ });
  assert.equal(option.disabled, true);
  assert.equal(screen.getByLabelText(/^Repository/).value, "");
  assert.equal(pushes.length, 0);
});

test("[#156] without a GitHub connection the step offers the install and blocks Continue", async () => {
  const client = mount();
  client.removeQueries({ queryKey: wizardKeys.repositories("o1") });
  handlers["GET /api/v1/orgs/{orgId}/github/repositories"] = () =>
    reply(409, { code: "M1_GITHUB_NOT_CONNECTED", detail: "Connect GitHub.", status: 409 });
  cleanup();
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(ProjectWizard, { orgSlug: "acme" }),
    ),
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Project name/), "ChainVault");
  await user.click(screen.getByRole("button", { name: /Continue to repository/ }));
  await screen.findByText(/GitHub connection · Not connected/);
  assert.equal(
    screen.getByRole("link", { name: "Install GitHub App" }).getAttribute("href"),
    "/orgs/acme/integrations",
  );
  assert.equal(screen.getByRole("button", { name: /Connect repository/ }).disabled, true);
});

test("[#156] GitHub disconnected after the list loaded blocks Continue, even with a repository chosen", async () => {
  mount();
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/Project name/), "ChainVault");
  await user.click(screen.getByRole("button", { name: /Continue to repository/ }));
  await user.selectOptions(screen.getByLabelText(/^Repository/), "r1");
  assert.equal(screen.getByRole("button", { name: /Connect repository/ }).disabled, false);
  handlers["GET /api/v1/orgs/{orgId}/github/repositories"] = () =>
    reply(409, { code: "M1_GITHUB_NOT_CONNECTED", detail: "Connect GitHub.", status: 409 });
  await user.click(screen.getByRole("button", { name: "Refresh list" }));
  await screen.findByText(/GitHub connection · Not connected/);
  assert.equal(screen.getByRole("button", { name: /Connect repository/ }).disabled, true);
});
