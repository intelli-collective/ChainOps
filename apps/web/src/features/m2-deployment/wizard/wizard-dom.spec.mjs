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

test("[AC-209] Load more pages runs per cursor, shows disabled non-main/failed rows, and keeps run table visible on options error", async () => {
  const NON_MAIN_ID = "019ae000-0000-7000-8000-000000000903";
  const FAILED_ID = "019ae000-0000-7000-8000-000000000904";
  const OLDER_ID = "019ae000-0000-7000-8000-000000000905";

  handlers["GET /api/v1/projects/{projectId}/runs"] = (init) => {
    const cursor = init?.params?.query?.cursor;
    if (!cursor) {
      return reply(200, {
        items: [
          {
            runId: NON_MAIN_ID,
            projectId: PROJECT_ID,
            runNumber: 130,
            status: "finished",
            outcome: "passed",
            branch: "feat/wip",
            commitSha: "1111111111111111111111111111111111111111",
            createdAt: "2026-10-27T10:00:00.000Z",
          },
          {
            runId: FAILED_ID,
            projectId: PROJECT_ID,
            runNumber: 129,
            status: "finished",
            outcome: "test_failed",
            branch: "main",
            commitSha: "2222222222222222222222222222222222222222",
            createdAt: "2026-10-27T09:00:00.000Z",
          },
        ],
        nextCursor: "cursor-129",
      });
    }
    return reply(200, {
      items: [
        {
          runId: OLDER_ID,
          projectId: PROJECT_ID,
          runNumber: 120,
          status: "finished",
          outcome: "passed",
          branch: "main",
          commitSha: "3333333333333333333333333333333333333333",
          createdAt: "2026-10-20T09:00:00.000Z",
        },
      ],
      nextCursor: null,
    });
  };

  handlers["GET /api/v1/projects/{projectId}/deployments/eligibility"] = () =>
    reply(200, {
      runs: [
        {
          runId: OLDER_ID,
          approvalStatus: "approved",
          approvalSource: "human",
          approvedAt: "2026-10-20T09:05:00.000Z",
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
    reply(503, {
      status: 503,
      code: "PLATFORM_UNAVAILABLE",
      detail: "Artifact service unavailable",
      correlationId: "corr-opt",
    });

  const user = userEvent.setup();
  mount();

  await waitFor(() => {
    assert.ok(screen.getByText("Run #130"));
    assert.ok(screen.getByText("Not a release branch (NOT_RELEASE_BRANCH)"));
    assert.ok(screen.getByText("Run not passed"));
  });
  assert.equal(screen.getByRole("radio", { name: "Run #130" }).disabled, true);
  assert.equal(screen.getByRole("radio", { name: "Run #129" }).disabled, true);

  const loadMore = screen.getByRole("button", { name: "Load more" });
  await user.click(loadMore);

  await waitFor(() => {
    assert.ok(screen.getByText("Run #120"));
    assert.equal(screen.getByRole("radio", { name: "Run #120" }).disabled, false);
  });

  await user.click(screen.getByRole("radio", { name: "Run #120" }));

  await waitFor(() => {
    assert.ok(screen.getByText("ChainOps is temporarily unavailable. Try again shortly."));
  });
  // Run table and Back button stay visible and usable (R209-06).
  assert.ok(screen.getByRole("radio", { name: "Run #120" }));
  assert.ok(screen.getByRole("link", { name: "Back" }));
});

test("[AC-209] failed Load more or later eligibility keeps loaded runs on screen and shows error below table", async () => {
  const FIRST_ID = "019ae000-0000-7000-8000-000000000906";
  const SECOND_ID = "019ae000-0000-7000-8000-000000000907";

  handlers["GET /api/v1/projects/{projectId}/runs"] = (init) => {
    const cursor = init?.params?.query?.cursor;
    if (!cursor) {
      return reply(200, {
        items: [
          {
            runId: FIRST_ID,
            projectId: PROJECT_ID,
            runNumber: 135,
            status: "finished",
            outcome: "passed",
            branch: "main",
            commitSha: "4444444444444444444444444444444444444444",
            createdAt: "2026-10-28T10:00:00.000Z",
          },
        ],
        nextCursor: "cursor-135",
      });
    }
    return reply(200, {
      items: [
        {
          runId: SECOND_ID,
          projectId: PROJECT_ID,
          runNumber: 134,
          status: "finished",
          outcome: "passed",
          branch: "main",
          commitSha: "5555555555555555555555555555555555555555",
          createdAt: "2026-10-28T09:00:00.000Z",
        },
      ],
      nextCursor: null,
    });
  };

  let eligCalls = 0;
  handlers["GET /api/v1/projects/{projectId}/deployments/eligibility"] = () => {
    eligCalls += 1;
    if (eligCalls === 1) {
      return reply(200, {
        runs: [
          {
            runId: FIRST_ID,
            approvalStatus: "approved",
            approvalSource: "human",
            approvedAt: "2026-10-28T10:05:00.000Z",
            policyDecision: "allowed",
            policyVersion: 3,
            targets: {
              local_hardhat: { allowed: true, denialReasons: [] },
              sepolia: { allowed: true, denialReasons: [] },
            },
          },
        ],
      });
    }
    return reply(503, {
      status: 503,
      code: "PLATFORM_UNAVAILABLE",
      detail: "Gate unavailable",
      correlationId: "corr-page2",
    });
  };

  const user = userEvent.setup();
  mount();

  await waitFor(() => {
    assert.ok(screen.getByRole("radio", { name: "Run #135" }));
    assert.equal(screen.getByRole("radio", { name: "Run #135" }).disabled, false);
  });

  await user.click(screen.getByRole("button", { name: "Load more" }));

  await waitFor(() => {
    assert.ok(screen.getByText("ChainOps is temporarily unavailable. Try again shortly."));
  });
  // First-page runs remain visible and selectable!
  assert.ok(screen.getByRole("radio", { name: "Run #135" }));
  assert.equal(screen.getByRole("radio", { name: "Run #135" }).disabled, false);
});

test("[#247] copy address shows toast on success and error on failure; faucet link shown for Sepolia only", async () => {
  const ARTIFACT_ID = "019ae000-0000-7000-8000-000000000801";
  const LOCAL_ENV_ID = "019ae000-0000-7000-8000-000000000701";
  const SEPOLIA_ENV_ID = "019ae000-0000-7000-8000-000000000702";
  const WALLET_ADDR = "0x7B21A4dE93C05f18b6A2D1c47e3F90aB6c1D9E04";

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
      ],
    });
  handlers["GET /api/v1/projects/{projectId}/deployments/eligibility"] = () =>
    reply(200, {
      runs: [
        {
          runId: AUTO_RUN_ID,
          approvalStatus: "approved",
          approvalSource: "human",
          approvedAt: "2026-10-26T14:29:00.000Z",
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
      runId: AUTO_RUN_ID,
      artifacts: [
        {
          artifactId: ARTIFACT_ID,
          runId: AUTO_RUN_ID,
          contractName: "Token",
          sourcePath: "contracts/Token.sol",
          sha256: "b4f8c9a1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
          kind: "deployable",
        },
      ],
      environments: [
        {
          id: LOCAL_ENV_ID,
          projectId: PROJECT_ID,
          name: "Local Hardhat",
          network: "local_hardhat",
          chainId: 31337,
          confirmations: 0,
          connectionStatus: "reachable",
          walletAddress: WALLET_ADDR,
          balanceWei: "1000000000000000000",
        },
        {
          id: SEPOLIA_ENV_ID,
          projectId: PROJECT_ID,
          name: "Sepolia Staging",
          network: "sepolia",
          chainId: 11155111,
          confirmations: 2,
          connectionStatus: "reachable",
          walletAddress: WALLET_ADDR,
          balanceWei: "500000000000000000",
        },
      ],
    });

  let copiedValue = null;
  let shouldFailCopy = false;
  const origSecure = Object.getOwnPropertyDescriptor(globalThis.window, "isSecureContext");
  const origClipboard = Object.getOwnPropertyDescriptor(globalThis.navigator, "clipboard");
  try {
    const user = userEvent.setup();
    Object.defineProperty(globalThis.window, "isSecureContext", {
      value: true,
      configurable: true,
    });
    Object.defineProperty(globalThis.navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          if (shouldFailCopy) throw new Error("denied");
          copiedValue = text;
        },
      },
      configurable: true,
    });
    mount();
    await user.click(await screen.findByRole("radio", { name: "Run #128" }));
    await user.click(await screen.findByRole("radio", { name: "Token" }));
    await user.click(screen.getByRole("button", { name: /Continue to Network/i }));

    // Local Hardhat: no faucet link.
    await user.click(await screen.findByRole("radio", { name: "Local Hardhat" }));
    assert.equal(screen.queryByRole("link", { name: /Get Sepolia test ETH/i }), null);

    // Sepolia: shows faucet link with target="_blank" and rel="noopener noreferrer".
    await user.click(screen.getByRole("radio", { name: "Sepolia Staging" }));
    const faucet = screen.getByRole("link", { name: /Get Sepolia test ETH/i });
    assert.equal(faucet.getAttribute("target"), "_blank");
    assert.equal(faucet.getAttribute("rel"), "noopener noreferrer");

    // Copy address success raises toast.
    await user.click(screen.getByRole("button", { name: "Copy deployer address" }));
    assert.equal(copiedValue, WALLET_ADDR);
    await screen.findByText("Address copied");
    await screen.findByText("The deployer address is ready to paste into your wallet.");

    // Copy address failure shows clear message.
    shouldFailCopy = true;
    await user.click(screen.getByRole("button", { name: "Copy deployer address" }));
    await screen.findByText("Could not copy address.");

    // Failed Refresh shows error by code using ErrorDisplay + WIZARD_ERROR_MESSAGES.
    handlers["GET /api/v1/projects/{projectId}/deployments/options"] = () =>
      reply(503, {
        status: 503,
        code: "PLATFORM_UNAVAILABLE",
        detail: "RPC down",
        correlationId: "corr-refresh-fail",
      });
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => {
      assert.equal(screen.getAllByText(/ChainOps is temporarily unavailable/).length, 1);
    });
    // The last known environments stay on screen.
    assert.ok(screen.getByRole("radio", { name: "Sepolia Staging" }));
  } finally {
    if (origSecure) Object.defineProperty(globalThis.window, "isSecureContext", origSecure);
    if (origClipboard) Object.defineProperty(globalThis.navigator, "clipboard", origClipboard);
  }
});
