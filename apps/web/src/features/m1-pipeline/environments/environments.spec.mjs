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

const { AddEnvironmentForm, EnvironmentsView } = await import("#m1/environments");
const {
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
  assert.match(html, /checked Oct 27, 10:05 UTC/);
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
