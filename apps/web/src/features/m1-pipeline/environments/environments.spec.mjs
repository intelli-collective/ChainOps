// Tests for the environments list and add screens (#177). Run with
// `node --import ../../../components/register-test-modules.mjs --test` (see apps/web package.json).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { URL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const stubs = new URL("./test-stubs.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/link") return { url: stubs, shortCircuit: true };
    if (specifier === "next/navigation") return { url: stubs, shortCircuit: true };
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

const { AddEnvironmentForm, EditEnvironmentForm, EnvironmentsView } =
  await import("#m1/environments");
const { ConnectionTestResult } = await import("./environment-actions.tsx");
const {
  checkErrorMessage,
  draftFromEnvironment,
  formatEth,
  parseBalance,
  parseConnectionTest,
  toUpdateRequest,
  validateEditDraft,
  emptyDraft,
  formatChecked,
  parseEditAccess,
  parseEnvironments,
  shortAddress,
  toRequest,
  validateDraft,
  UnreadableEnvironmentError,
} = await import("./environments.ts");

const SEPOLIA_RPC = "https://rpc.example.invalid/v3/<SEPOLIA_RPC_KEY>";

const sepolia = {
  id: "0198aaaa-0000-7000-8000-000000000001",
  projectId: "0198aaaa-0000-7000-8000-0000000000aa",
  name: "Sepolia Testnet",
  network: "sepolia",
  chainId: "11155111",
  confirmations: 2,
  explorerUrl: "https://sepolia.etherscan.io",
  watcherAutoStart: true,
  connectionStatus: "reachable",
  connectionCheckedAt: "2026-10-27T10:05:00.000Z",
  deploymentRulesSummary: "Human approval required on the run",
  walletAddress: "0x4cD0534C4938247Fa8e1D2c730986f4A9cE2D1F0",
  rpcUrlStored: true,
  createdAt: "2026-10-27T10:05:00.000Z",
};
const local = {
  ...sepolia,
  id: "0198aaaa-0000-7000-8000-000000000002",
  name: "Local Hardhat",
  network: "local_hardhat",
  chainId: "31337",
  confirmations: 1,
  explorerUrl: null,
  connectionStatus: "unreachable",
  deploymentRulesSummary: "System or human approval on the run",
  walletAddress: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
  rpcUrlStored: false,
};

const render = (element) => renderToStaticMarkup(element);
const view = (
  access,
  environments = [sepolia, local].map((e) => parseEnvironments({ items: [e] })[0]),
) =>
  render(
    createElement(EnvironmentsView, { orgSlug: "acme", projectId: "p1", environments, access }),
  );

test("[AC-177-01] the list shows each environment with its connection state", () => {
  const html = view({ visibility: "shown", reason: null });
  assert.match(html, /Sepolia Testnet/);
  assert.match(html, /Local Hardhat/);
  assert.match(html, /Reachable/);
  assert.match(html, /Unreachable/);
  assert.match(html, /Chain ID 31337/);
  assert.match(html, /checked <time[^>]*>27 Oct 2026, 10:05:00 GMT/);
  assert.match(html, /0xf39F…2266/);
});

test("[AC-177-02] the RPC URL is never drawn, only that one is stored", () => {
  const html = view({ visibility: "shown", reason: null });
  assert.match(html, /RPC URL stored, encrypted/);
  assert.doesNotMatch(html, /https:\/\/rpc\./);
  assert.doesNotMatch(html, /SEPOLIA_RPC_KEY/);
});

test("[AC-177-03] Add environment is shown to a PM, disabled with a reason for an admin, hidden otherwise", () => {
  assert.match(view({ visibility: "shown", reason: null }), /href="[^"]*\/environments\/new"/);
  const disabled = view({ visibility: "disabled", reason: "Only the project PM can change this." });
  assert.doesNotMatch(disabled, /environments\/new/);
  assert.match(disabled, /<button[^>]*disabled/);
  assert.match(disabled, /Only the project PM can change this\./);
  const hidden = view({ visibility: "hidden", reason: null });
  assert.doesNotMatch(hidden, /Add environment/);
});

test("[AC-177-04] an empty project shows an empty state", () => {
  assert.match(view({ visibility: "shown", reason: null }, []), /No environments yet/);
});

test("[AC-177-05] an unreadable list is an error, not a blank screen", () => {
  assert.throws(
    () => parseEnvironments({ items: [{ ...sepolia, network: "mainnet" }] }),
    UnreadableEnvironmentError,
  );
  assert.throws(() => parseEnvironments([]), UnreadableEnvironmentError);
});

test("[AC-177-06] only environment.edit decides the access, and unreadable means hidden", () => {
  const items = [
    { action: "project.view", visibility: "shown", reason: null },
    { action: "environment.edit", visibility: "hidden", reason: null },
  ];
  assert.equal(parseEditAccess({ items }).visibility, "hidden");
  assert.equal(
    parseEditAccess({
      items: [
        {
          action: "environment.edit",
          visibility: "disabled",
          reason: { code: "ROLE_INSUFFICIENT", message: "PM only." },
        },
      ],
    }).reason,
    "PM only.",
  );
  assert.equal(parseEditAccess({ nope: 1 }).visibility, "hidden");
  assert.equal(parseEditAccess({ items: [] }).visibility, "hidden");
});

test("[AC-177-07] the form needs a name, and a Sepolia RPC URL that is https", () => {
  assert.deepEqual(validateDraft({ ...emptyDraft, name: "Local" }), {});
  assert.equal(validateDraft(emptyDraft).name, "Enter a name.");
  const draft = { ...emptyDraft, name: "S", network: "sepolia" };
  assert.equal(validateDraft(draft).rpcUrl, "Enter the RPC URL.");
  assert.match(validateDraft({ ...draft, rpcUrl: "http://rpc.example.invalid" }).rpcUrl, /https/);
  assert.equal(validateDraft({ ...draft, rpcUrl: SEPOLIA_RPC }).rpcUrl, undefined);
  assert.match(
    validateDraft({ ...draft, rpcUrl: SEPOLIA_RPC, explorerUrl: "http://e.example.invalid" })
      .explorerUrl,
    /https/,
  );
});

test("[AC-177-08] Local sends no RPC URL, Sepolia sends it once, and neither sends a chain ID", () => {
  const localRequest = toRequest({ ...emptyDraft, name: " Local ", rpcUrl: SEPOLIA_RPC });
  assert.deepEqual(localRequest, {
    name: "Local",
    network: "local_hardhat",
    watcherAutoStart: true,
  });
  const sepoliaRequest = toRequest({
    ...emptyDraft,
    name: "S",
    network: "sepolia",
    rpcUrl: ` ${SEPOLIA_RPC} `,
  });
  assert.equal(sepoliaRequest.rpcUrl, SEPOLIA_RPC);
  assert.equal("chainId" in sepoliaRequest, false);
});

test("[AC-177-09] the Sepolia RPC URL field is masked and the form shows network defaults read-only", () => {
  const props = {
    errors: {},
    formError: undefined,
    saving: false,
    cancelHref: "/x",
    onChange() {},
    onSubmit() {},
  };
  const html = render(
    createElement(AddEnvironmentForm, {
      ...props,
      draft: { ...emptyDraft, name: "S", network: "sepolia", rpcUrl: SEPOLIA_RPC },
    }),
  );
  assert.match(html, /<label[^>]*>RPC URL/);
  assert.match(html, /type="password"/);
  assert.match(html, /11155111 · from network/);
  assert.match(html, /Approved runs only/);
  const localHtml = render(createElement(AddEnvironmentForm, { ...props, draft: emptyDraft }));
  assert.doesNotMatch(localHtml, /<label[^>]*>RPC URL/);
  assert.doesNotMatch(localHtml, /type="password"/);
  assert.match(localHtml, /31337 · from network/);
  assert.match(localHtml, /Any passed run/);
});

test("[AC-177-10] a refusal from the server is shown as a message, field errors beside the field", () => {
  const html = render(
    createElement(AddEnvironmentForm, {
      draft: { ...emptyDraft, name: "S" },
      errors: { name: "Enter a name." },
      formError: "This RPC endpoint is on a different chain.",
      saving: false,
      cancelHref: "/x",
      onChange() {},
      onSubmit() {},
    }),
  );
  assert.match(html, /role="alert"[^>]*>This RPC endpoint is on a different chain\./);
  assert.match(html, /Enter a name\./);
});

test("address and time formats", () => {
  assert.equal(shortAddress(sepolia.walletAddress), "0x4cD0…D1F0");
  assert.equal(formatChecked("not a date"), "—");
});

const sepoliaView = parseEnvironments({ items: [sepolia] })[0];
const localView = parseEnvironments({ items: [local] })[0];

test("[AC-201-01] the edit form never holds the saved RPC URL and masks a new one", () => {
  const draft = draftFromEnvironment(sepoliaView);
  assert.equal(draft.rpcUrl, "");
  const html = render(
    createElement(EditEnvironmentForm, {
      environment: sepoliaView,
      draft,
      errors: {},
      formError: undefined,
      saving: false,
      cancelHref: "/x",
      onChange() {},
      onSubmit() {},
    }),
  );
  assert.match(html, /type="password"/);
  assert.match(html, /Leave empty to keep the saved URL/);
  assert.match(html, /11155111 · fixed/);
  assert.doesNotMatch(html, /https:\/\/rpc\./);
  const localHtml = render(
    createElement(EditEnvironmentForm, {
      environment: localView,
      draft: draftFromEnvironment(localView),
      errors: {},
      formError: undefined,
      saving: false,
      cancelHref: "/x",
      onChange() {},
      onSubmit() {},
    }),
  );
  assert.doesNotMatch(localHtml, /type="password"/);
});

test("[AC-201-02] an edit sends only what changed, never the network, and Local never sends an RPC URL", () => {
  const same = draftFromEnvironment(sepoliaView);
  assert.deepEqual(toUpdateRequest(same, sepoliaView), {});
  assert.deepEqual(toUpdateRequest({ ...same, rpcUrl: ` ${SEPOLIA_RPC} ` }, sepoliaView), {
    rpcUrl: SEPOLIA_RPC,
  });
  assert.deepEqual(
    toUpdateRequest(
      { ...same, name: " New ", explorerUrl: "", watcherAutoStart: false },
      sepoliaView,
    ),
    { name: "New", explorerUrl: null, watcherAutoStart: false },
  );
  const localDraft = { ...draftFromEnvironment(localView), rpcUrl: SEPOLIA_RPC };
  assert.equal("rpcUrl" in toUpdateRequest(localDraft, localView), false);
  assert.equal("network" in toUpdateRequest(same, sepoliaView), false);
});

test("[AC-201-03] a blank RPC URL keeps the saved one; a typed one must be https", () => {
  const draft = draftFromEnvironment(sepoliaView);
  assert.deepEqual(validateEditDraft(draft, "sepolia"), {});
  assert.ok(validateEditDraft({ ...draft, rpcUrl: "http://x.example" }, "sepolia").rpcUrl);
  assert.ok(validateEditDraft({ ...draft, name: " " }, "sepolia").name);
});

test("[AC-201-04] the test result shows each check, a dead URL shows a clear error and no URL", () => {
  const good = parseConnectionTest({
    status: "reachable",
    checkedAt: "2026-10-27T10:05:00.000Z",
    checks: {
      chainId: { ok: true, ran: true, value: "11155111", errorCode: null },
      latestBlock: { ok: true, ran: true, value: "7842313", errorCode: null },
      walletBalance: { ok: true, ran: true, value: "420000000000000000", errorCode: null },
    },
  });
  const goodHtml = render(createElement(ConnectionTestResult, { result: good }));
  assert.match(goodHtml, /Chain ID: 11155111/);
  assert.match(goodHtml, /Latest block: 7842313/);
  assert.match(goodHtml, /Deployer balance: 0\.42 ETH/);
  const dead = parseConnectionTest({
    status: "unreachable",
    checkedAt: "2026-10-27T10:05:00.000Z",
    checks: {
      chainId: { ok: false, ran: true, value: null, errorCode: "M1_RPC_TIMEOUT" },
      latestBlock: { ok: false, ran: false, value: null, errorCode: null },
      walletBalance: { ok: false, ran: false, value: null, errorCode: null },
    },
  });
  const deadHtml = render(createElement(ConnectionTestResult, { result: dead }));
  assert.match(deadHtml, /The network didn&#x27;t answer in time\./);
  assert.match(deadHtml, /Latest block: not checked/);
  assert.doesNotMatch(deadHtml, /https?:\/\//);
  assert.equal(
    checkErrorMessage("M1_ENVIRONMENT_WRONG_CHAIN"),
    "This RPC endpoint is on a different chain.",
  );
  assert.equal(checkErrorMessage("SOMETHING_ELSE"), "The network returned an error.");
  assert.throws(
    () => parseConnectionTest({ status: "bad", checks: {} }),
    UnreadableEnvironmentError,
  );
});

test("[AC-201-05] balance is read from a wei string with BigInt, rounded down, never a JS number", () => {
  assert.equal(formatEth("420000000000000000"), "0.42");
  assert.equal(formatEth("12000000000000000"), "0.012");
  assert.equal(formatEth("10000000000000000000000"), "10000");
  assert.equal(formatEth("123456789123456789012"), "123.4567");
  assert.equal(formatEth("0"), "0");
  assert.deepEqual(
    parseBalance({ balanceWei: "12", readAt: "2026-10-27T10:05:00.000Z", lowBalanceFlagged: true }),
    { balanceWei: "12", readAt: "2026-10-27T10:05:00.000Z", lowBalanceFlagged: true },
  );
  assert.throws(() => parseBalance({ balanceWei: 12, readAt: "x", lowBalanceFlagged: false }));
});

test("[AC-201-06] the list draws the actions slot for each card", () => {
  const html = render(
    createElement(EnvironmentsView, {
      orgSlug: "acme",
      projectId: "p1",
      environments: [sepoliaView],
      access: { visibility: "shown", reason: null },
      renderActions: (e) => createElement("p", null, `actions for ${e.name}`),
    }),
  );
  assert.match(html, /actions for Sepolia Testnet/);
});
