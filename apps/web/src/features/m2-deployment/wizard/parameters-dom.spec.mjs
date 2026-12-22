import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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

const { DeployWizard } = await import("#m2/wizard");
const { calls, handlers } = await import("../../m5-platform/project-wizard/test-api-stub.mjs");
const { pushes } = await import("../../m5-platform/orgs/test-stubs.mjs");

const { Response } = globalThis;
const reply = (status, data) => {
  const response = Response.json(data ?? {}, { status });
  return status < 400 ? { data, response } : { error: data, response };
};

const PROJECT_ID = "019ae000-0000-7000-8000-000000000301";
const RUN_ID = "019ae000-0000-7000-8000-000000000901";
const ARTIFACT_ID = "019ae000-0000-7000-8000-000000000801";
const ENV_ID = "019ae000-0000-7000-8000-000000000701";
const ADDRESS = "0x7B21A4dE93C05f18b6A2D1c47e3F90aB6c1D9E04";
const PREFLIGHT = "POST /api/v1/projects/{projectId}/deployments/preflight";

function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: 0 } },
  });
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(DeployWizard, { orgSlug: "chainops-team", projectId: PROJECT_ID }),
    ),
  );
}

afterEach(() => {
  cleanup();
  calls.length = 0;
  for (const key of Object.keys(handlers)) delete handlers[key];
});

function seed() {
  handlers["GET /api/v1/projects/{projectId}/runs"] = () =>
    reply(200, {
      items: [
        {
          runId: RUN_ID,
          projectId: PROJECT_ID,
          runNumber: 128,
          status: "finished",
          outcome: "passed",
          branch: "main",
          commitSha: "a3f9c2e111111111111111111111111111111111",
          createdAt: "2026-10-26T14:28:00.000Z",
        },
      ],
      nextCursor: null,
    });
  handlers["GET /api/v1/projects/{projectId}/deployments/eligibility"] = () =>
    reply(200, {
      runs: [
        {
          runId: RUN_ID,
          approvalStatus: "approved",
          approvalSource: "human",
          approvedAt: "2026-10-26T14:28:00.000Z",
          policyDecision: "allowed",
          policyVersion: 3,
          targets: {
            local_hardhat: { allowed: true, denialReasons: [] },
            sepolia: { allowed: true, denialReasons: [] },
          },
        },
      ],
    });
  handlers["GET /api/v1/projects/{projectId}/deployments/options"] = () =>
    reply(200, {
      runId: RUN_ID,
      artifacts: [
        {
          artifactId: ARTIFACT_ID,
          runId: RUN_ID,
          contractName: "Escrow",
          sourcePath: "contracts/Escrow.sol",
          kind: "deployable",
          sha256: "8a847fe9c1d3b6e7700000000000000000000000000000000000000000000000",
        },
      ],
      environments: [
        {
          id: ENV_ID,
          projectId: PROJECT_ID,
          name: "Local Hardhat",
          network: "local_hardhat",
          chainId: 31337,
          confirmations: 1,
          walletAddress: "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          connectionStatus: "reachable",
          balanceWei: "10000000000000000000",
        },
      ],
    });
  handlers["GET /api/v1/projects/{projectId}/deployments/constructor"] = () =>
    reply(200, {
      artifactId: ARTIFACT_ID,
      contractName: "Escrow",
      payable: false,
      inputs: [{ name: "arbiter", type: "address" }],
    });
}

async function reachParameters(user) {
  mount();
  await user.click(await screen.findByRole("radio", { name: "Run #128" }));
  await user.click(await screen.findByRole("radio", { name: "Escrow" }));
  await user.click(screen.getByRole("button", { name: /Continue to Network/ }));
  await user.click(await screen.findByRole("radio", { name: "Local Hardhat" }));
  await user.click(screen.getByRole("button", { name: /Continue to Parameters/ }));
  return screen.findByLabelText(/arbiter \(address\)/);
}

const STALE = "This estimate is old. Refresh it.";

const answer = {
  gasLimit: "768134",
  maxFeePerGasWei: "25000000000",
  maxCostWei: "16000000000000000",
  balanceWei: "420000000000000000",
  balanceAfterWei: "404000000000000000",
};

test("[AC-#212-01] a bad argument is refused on the field before any request is sent", async () => {
  seed();
  const user = userEvent.setup();
  const input = await reachParameters(user);
  await user.type(input, "0x123");
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  assert.match((await screen.findByRole("alert")).textContent, /42-character Ethereum address/);
  assert.equal(input.getAttribute("aria-invalid"), "true");
  assert.ok(screen.getByText("Parameters invalid"));
  assert.equal(calls.filter((c) => c.path.endsWith("/preflight")).length, 0);
  assert.equal(screen.getByRole("button", { name: /Continue to Review/ }).disabled, true);
});

test("[AC-#212-02] valid arguments show the estimate and maximum cost, then Review", async () => {
  seed();
  handlers[PREFLIGHT] = () => reply(200, answer);
  const user = userEvent.setup();
  const input = await reachParameters(user);
  await user.type(input, ADDRESS);
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));

  await waitFor(() => assert.ok(screen.getByText("768,134 gas")));
  assert.ok(screen.getByText("0.016 ETH"));
  assert.ok(screen.getByText("Enough funds · no top-up needed"));
  assert.ok(screen.getByText("Enough for about 25 more deployments"));
  const sent = calls.find((c) => c.path.endsWith("/preflight")).init.body;
  assert.deepEqual(sent.constructorArgs, [ADDRESS]);
  assert.equal(sent.valueWei, "0");
  assert.equal(sent.artifactId, ARTIFACT_ID);

  await user.click(screen.getByRole("button", { name: /Continue to Review/ }));
  assert.ok(await screen.findByText("Deployment details"));
  assert.ok(screen.getByText(/arbiter: 0x7B21/));
  assert.ok(screen.getByText("Parameters valid"));
  assert.equal(screen.getByRole("button", { name: /Deploy now/ }).disabled, false);
  await user.click(screen.getByRole("button", { name: /Back/ }));
  assert.equal(screen.getByLabelText(/arbiter \(address\)/).value, ADDRESS);
});

const REQUEST = "POST /api/v1/projects/{projectId}/deployments";
const DEPLOYMENT_ID = "019ae000-0000-7000-8000-000000000a01";

async function reachReview(user) {
  seed();
  handlers[PREFLIGHT] = () => reply(200, answer);
  await user.type(await reachParameters(user), ADDRESS);
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  await waitFor(() => assert.ok(screen.getByText("768,134 gas")));
  await user.click(screen.getByRole("button", { name: /Continue to Review/ }));
  return screen.findByRole("button", { name: /Deploy now/ });
}

test("[AC-#213] Deploy now sends one request and opens the deployment", async () => {
  pushes.length = 0;
  const user = userEvent.setup();
  const button = await reachReview(user);
  handlers[REQUEST] = () => reply(201, { id: DEPLOYMENT_ID });

  await user.dblClick(button);

  await waitFor(() => assert.equal(pushes.length, 1));
  assert.ok(pushes[0].endsWith(`/deployments/${DEPLOYMENT_ID}`), pushes[0]);
  const sent = calls.filter((c) => c.method === "POST" && !c.path.endsWith("/preflight"));
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].init.body.constructorArgs, [ADDRESS]);
  assert.match(sent[0].init.params.header["Idempotency-Key"], /^[0-9a-f-]{36}$/);
});

test("[AC-#213] a refused Deploy now says why and a retry reuses the same key", async () => {
  pushes.length = 0;
  const user = userEvent.setup();
  const button = await reachReview(user);
  handlers[REQUEST] = () =>
    reply(409, {
      status: 409,
      code: "M2_PREFLIGHT_FAILED",
      detail: "Deployment preflight failed.",
      denialReasons: [{ code: "WALLET_BUSY", message: "Another attempt is pending." }],
    });

  await user.click(button);
  await waitFor(() =>
    assert.ok(screen.getByText("Another deployment is already pending for this wallet.")),
  );
  await user.click(screen.getByRole("button", { name: /Deploy now/ }));

  await waitFor(() => {
    const keys = calls
      .filter((c) => c.method === "POST" && !c.path.endsWith("/preflight"))
      .map((c) => c.init.params.header["Idempotency-Key"]);
    assert.equal(keys.length, 2);
    assert.equal(keys[0], keys[1]);
  });
  assert.equal(pushes.length, 0);
});

test("[AC-#212-04] an invalid argument named by the server shows as a field error", async () => {
  seed();
  handlers[PREFLIGHT] = () =>
    reply(409, {
      status: 422,
      code: "M2_PREFLIGHT_FAILED",
      detail: "Deployment preflight failed.",
      correlationId: "c-1",
      denialReasons: [
        {
          code: "CONSTRUCTOR_ARGS_INVALID",
          message: "Argument 1 (arbiter, address): the value does not match the type.",
        },
      ],
    });
  const user = userEvent.setup();
  const input = await reachParameters(user);
  // Passes the browser check (40 hex characters) but the server refuses it.
  await user.type(input, ADDRESS);
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  assert.match((await screen.findByRole("alert")).textContent, /does not match the type/);
  assert.ok(screen.getByText("Parameters invalid"));
  assert.equal(screen.getByRole("button", { name: /Continue to Review/ }).disabled, true);
});

test("[AC-#212-03] a low balance blocks Review and says why", async () => {
  seed();
  handlers[PREFLIGHT] = () =>
    reply(409, {
      status: 422,
      code: "M2_PREFLIGHT_FAILED",
      detail: "Deployment preflight failed.",
      correlationId: "c-2",
      denialReasons: [
        { code: "INSUFFICIENT_BALANCE", message: "Deployer wallet balance is below the max cost." },
        { code: "GAS_LIMIT_EXCEEDED", message: "x" },
      ],
    });
  const user = userEvent.setup();
  const input = await reachParameters(user);
  await user.type(input, ADDRESS);
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  assert.ok(await screen.findByText(/balance is below the maximum cost/));
  assert.ok(screen.getByText(/more gas than the network allows/));
  assert.equal(screen.getByRole("button", { name: /Continue to Review/ }).disabled, true);

  // Editing the value clears the refusal; nothing stale stays on screen.
  await user.type(input, "0");
  assert.equal(screen.queryByText(/balance is below the maximum cost/), null);
});

test("[#247] refresh reloads deployment options and re-runs an existing estimate", async () => {
  seed();
  let preflightCalls = 0;
  let optionsCalls = 0;
  const baseOptions = handlers["GET /api/v1/projects/{projectId}/deployments/options"];
  handlers["GET /api/v1/projects/{projectId}/deployments/options"] = () => {
    optionsCalls += 1;
    const res = baseOptions();
    if (optionsCalls >= 2) {
      res.data.environments[0].balanceWei = "2000000000000000000";
    }
    return res;
  };
  handlers[PREFLIGHT] = () => {
    preflightCalls += 1;
    return reply(200, answer);
  };
  const user = userEvent.setup();
  const input = await reachParameters(user);
  await user.type(input, ADDRESS);
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  await screen.findByText("768,134 gas");
  assert.equal(preflightCalls, 1);

  const callsBeforeRefresh = optionsCalls;
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => {
    assert.ok(optionsCalls > callsBeforeRefresh);
    assert.equal(preflightCalls, 2);
  });
});

test("[#247] an estimate is marked old after 60 seconds", async (t) => {
  seed();
  handlers[PREFLIGHT] = () => reply(200, answer);
  const user = userEvent.setup();
  const input = await reachParameters(user);
  await user.type(input, ADDRESS);

  // From here the timers are fake: userEvent and findBy* would wait on them for ever.
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const settle = () =>
    act(async () => {
      t.mock.timers.tick(1);
      await new Promise((resolve) => globalThis.setImmediate(resolve));
    });
  fireEvent.click(screen.getByRole("button", { name: "Validate parameters" }));
  for (let i = 0; i < 100 && !screen.queryByText("768,134 gas"); i += 1) await settle();
  assert.ok(screen.getByText("768,134 gas"));

  act(() => t.mock.timers.tick(59_000));
  assert.equal(screen.queryByText(STALE), null);
  act(() => t.mock.timers.tick(1_000));
  assert.ok(screen.getByText(STALE));
  t.mock.timers.reset();
});

async function reachReviewScreen(user) {
  const input = await reachParameters(user);
  await user.type(input, ADDRESS);
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  await screen.findByText("768,134 gas");
  await user.click(screen.getByRole("button", { name: /Continue to Review/ }));
  await screen.findByRole("region", { name: "Deployment details" });
}

test("[#247] Refresh on Review stays on Review while the estimate is re-run", async () => {
  seed();
  handlers[PREFLIGHT] = () => reply(200, answer);
  const user = userEvent.setup();
  await reachReviewScreen(user);
  let release;
  handlers[PREFLIGHT] = () => new Promise((resolve) => (release = resolve));

  await user.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => assert.ok(release));
  assert.ok(screen.getByRole("region", { name: "Deployment details" }));
  assert.equal(screen.queryByText("1. Select an environment"), null);

  release(reply(200, { ...answer, gasLimit: "900000" }));
  await screen.findAllByText("900,000 gas");
  assert.ok(screen.getByRole("region", { name: "Deployment details" }));
});

test("[#247] a refused re-estimate on Review goes back to Parameters with the reason", async () => {
  seed();
  handlers[PREFLIGHT] = () => reply(200, answer);
  const user = userEvent.setup();
  await reachReviewScreen(user);
  let calls = 0;
  handlers[PREFLIGHT] = () => {
    calls += 1;
    return reply(409, {
      status: 409,
      code: "M2_PREFLIGHT_FAILED",
      denialReasons: [{ code: "INSUFFICIENT_BALANCE", message: "Below the maximum cost." }],
    });
  };

  await user.click(screen.getByRole("button", { name: "Refresh" }));
  await screen.findByText(/balance is below the maximum cost/);
  assert.ok(screen.getByLabelText(/arbiter \(address\)/));

  // After a top-up the refused check can be run again from the same place.
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  await waitFor(() => assert.equal(calls, 2));
});

function seedPayable(payable) {
  seed();
  handlers["GET /api/v1/projects/{projectId}/deployments/constructor"] = () =>
    reply(200, {
      artifactId: ARTIFACT_ID,
      contractName: "Escrow",
      payable,
      inputs: [{ name: "arbiter", type: "address" }],
    });
  handlers[PREFLIGHT] = () => reply(200, answer);
}

test("[AC-#246-02] a non-payable constructor has no value field and sends valueWei 0", async () => {
  seedPayable(false);
  const user = userEvent.setup();
  const input = await reachParameters(user);
  assert.equal(screen.queryByLabelText(/Value to send/), null);
  await user.type(input, ADDRESS);
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  await waitFor(() => assert.ok(screen.getByText("768,134 gas")));
  assert.equal(calls.find((c) => c.path.endsWith("/preflight")).init.body.valueWei, "0");
});

test("[AC-#246-03] a payable constructor sends the value in wei and shows it on Review", async () => {
  seedPayable(true);
  const user = userEvent.setup();
  const input = await reachParameters(user);
  await user.type(input, ADDRESS);
  await user.type(screen.getByLabelText(/Value to send/), "0.5");
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  await waitFor(() => assert.ok(screen.getByText("768,134 gas")));
  assert.equal(
    calls.find((c) => c.path.endsWith("/preflight")).init.body.valueWei,
    "500000000000000000",
  );
  assert.ok(screen.getByText(/Value sent with the deployment: 0.5 ETH/));
  await user.click(screen.getByRole("button", { name: /Continue to Review/ }));
  assert.ok(await screen.findByText("Value sent"));
});

test("[AC-#246-04] a bad value shows a field error and sends no estimate", async () => {
  seedPayable(true);
  const user = userEvent.setup();
  const input = await reachParameters(user);
  await user.type(input, ADDRESS);
  await user.type(screen.getByLabelText(/Value to send/), "abc");
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  assert.match((await screen.findByRole("alert")).textContent, /Enter an amount/);
  assert.equal(calls.filter((c) => c.path.endsWith("/preflight")).length, 0);
});

test("[AC-#246-03] Deploy now sends the same value that was estimated", async () => {
  seedPayable(true);
  pushes.length = 0;
  handlers[PREFLIGHT] = () => reply(200, answer);
  handlers[REQUEST] = () => reply(201, { id: DEPLOYMENT_ID });
  const user = userEvent.setup();
  const input = await reachParameters(user);
  await user.type(input, ADDRESS);
  await user.type(screen.getByLabelText(/Value to send/), "0.5");
  await user.click(screen.getByRole("button", { name: "Validate parameters" }));
  await waitFor(() => assert.ok(screen.getByText("768,134 gas")));
  await user.click(screen.getByRole("button", { name: /Continue to Review/ }));
  await user.click(await screen.findByRole("button", { name: /Deploy now/ }));

  await waitFor(() => assert.equal(pushes.length, 1));
  const sent = calls.filter((c) => c.method === "POST" && !c.path.endsWith("/preflight"));
  assert.equal(sent[0].init.body.valueWei, "500000000000000000");
});
