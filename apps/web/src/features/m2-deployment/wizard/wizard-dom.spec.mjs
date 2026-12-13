import "../../../components/dom-env.mjs";
import { registerHooks } from "node:module";
import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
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

const { Response } = globalThis;
const reply = (status, data) => {
  const response = Response.json(data ?? {}, { status });
  return status < 400 ? { data, response } : { error: data, response };
};

const PROJECT_ID = "019ae000-0000-7000-8000-000000000301";
const AUTO_RUN_ID = "019ae000-0000-7000-8000-000000000901";
const REJECTED_RUN_ID = "019ae000-0000-7000-8000-000000000902";

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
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

test("[AC-209] wizard steps 1 and 2 enforce run approval, artifact kind, and Sepolia human-approval rule", async () => {
  handlers["GET /api/v1/projects/{projectId}/runs"] = () =>
    reply(200, {
      items: [
        {
          runId: AUTO_RUN_ID,
          projectId: PROJECT_ID,
          runNumber: 128,
          status: "finished",
          outcome: "passed",
          branch: "main",
          commitSha: "a3f9c2e111111111111111111111111111111111",
          createdAt: "2026-10-26T14:28:00.000Z",
        },
        {
          runId: REJECTED_RUN_ID,
          projectId: PROJECT_ID,
          runNumber: 124,
          status: "finished",
          outcome: "passed",
          branch: "main",
          commitSha: "c9f0a31111111111111111111111111111111111",
          createdAt: "2026-10-24T16:05:00.000Z",
        },
      ],
      nextCursor: null,
    });

  handlers["GET /api/v1/projects/{projectId}/deployments/eligibility"] = () =>
    reply(200, {
      runs: [
        {
          runId: AUTO_RUN_ID,
          approvalStatus: "approved",
          approvalSource: "system",
          approvedAt: "2026-10-26T14:28:00.000Z",
          policyDecision: "allowed",
          policyVersion: 3,
          targets: {
            local_hardhat: { allowed: true, denialReasons: [] },
            sepolia: {
              allowed: false,
              denialReasons: [
                { code: "AUTO_APPROVAL_LOCAL_ONLY", message: "System approval is Local only" },
              ],
            },
          },
        },
        {
          runId: REJECTED_RUN_ID,
          approvalStatus: "rejected",
          approvalSource: "human",
          approvedAt: null,
          policyDecision: "allowed",
          policyVersion: 3,
          targets: {
            local_hardhat: {
              allowed: false,
              denialReasons: [{ code: "APPROVAL_REJECTED", message: "Rejected" }],
            },
            sepolia: {
              allowed: false,
              denialReasons: [{ code: "APPROVAL_REJECTED", message: "Rejected" }],
            },
          },
        },
      ],
    });

  handlers["GET /api/v1/projects/{projectId}/deployments/options"] = () =>
    reply(200, {
      runId: AUTO_RUN_ID,
      artifacts: [
        {
          artifactId: "019ae000-0000-7000-8000-000000000801",
          runId: AUTO_RUN_ID,
          contractName: "Escrow",
          sourcePath: "contracts/Escrow.sol",
          kind: "deployable",
          sha256: "8a847fe9c1d3b6e7700000000000000000000000000000000000000000000000",
        },
        {
          artifactId: "019ae000-0000-7000-8000-000000000802",
          runId: AUTO_RUN_ID,
          contractName: "MockToken",
          sourcePath: "contracts/test/MockToken.sol",
          kind: "test_only",
          sha256: "51c0a9e200000000000000000000000000000000000000000000000000000000",
        },
      ],
      environments: [
        {
          id: "019ae000-0000-7000-8000-000000000701",
          projectId: PROJECT_ID,
          name: "Local Hardhat",
          network: "local_hardhat",
          chainId: 31337,
          confirmations: 1,
          walletAddress: "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266",
          connectionStatus: "reachable",
          balanceWei: "10000000000000000000",
        },
        {
          id: "019ae000-0000-7000-8000-000000000702",
          projectId: PROJECT_ID,
          name: "Sepolia Testnet",
          network: "sepolia",
          chainId: 11155111,
          confirmations: 2,
          walletAddress: "0x4cD0534C4938247Fa8e1D2c730986f4A9cE2D1F0",
          connectionStatus: "reachable",
          balanceWei: "420000000000000000",
        },
      ],
    });

  const user = userEvent.setup();
  mount();

  await waitFor(() => {
    assert.ok(screen.getByText("Run #128"));
    assert.ok(screen.getByText(/APPROVAL_REJECTED/));
  });

  const rejectedRadio = screen.getByRole("radio", { name: "Run #124" });
  assert.equal(rejectedRadio.disabled, true);

  const run128Radio = screen.getByRole("radio", { name: "Run #128" });
  assert.equal(run128Radio.disabled, false);
  await user.click(run128Radio);

  await waitFor(() => {
    assert.ok(screen.getByText("Escrow"));
  });
  assert.equal(screen.getByRole("radio", { name: "MockToken" }).disabled, true);

  await user.click(screen.getByRole("radio", { name: "Escrow" }));
  const nextBtn = screen.getByRole("button", { name: /Continue to Network/ });
  assert.equal(nextBtn.disabled, false);
  await user.click(nextBtn);

  await waitFor(() => {
    assert.ok(screen.getByText("1. Select an environment"));
  });

  assert.equal(screen.getByRole("radio", { name: "Local Hardhat" }).disabled, false);
  assert.equal(screen.getByRole("radio", { name: "Sepolia Testnet" }).disabled, true);
  assert.ok(screen.getByText(/Needs human approval \(AUTO_APPROVAL_LOCAL_ONLY\)/));
  assert.ok(screen.getByText(/Signed by the deployment worker · no wallet needed/));
  assert.equal(screen.getByRole("button", { name: /Continue to Parameters/ }).disabled, true);
});

test("[AC-209] wizard displays ProblemDetails error state cleanly instead of crashing", async () => {
  handlers["GET /api/v1/projects/{projectId}/runs"] = () =>
    reply(403, {
      status: 403,
      code: "ROLE_INSUFFICIENT",
      detail: "Forbidden",
      correlationId: "corr-209",
    });

  mount();

  await waitFor(() => {
    assert.ok(screen.getByText("Forbidden"));
    assert.ok(screen.getByText("You do not have permission to request deployments."));
  });
});
