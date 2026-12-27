// Tests for the deployment list and detail screens (#203). Run with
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

const { DeploymentDetailView, DeploymentsView } = await import("#m2/deployments");
const {
  isFinal,
  parseDetail,
  parsePage,
  formatGwei,
  statusHistory,
  withFilter,
  firstPageOf,
  UnreadableDeploymentError,
} = await import("./deployments.ts");
const { ApiResponseError } = await import("#api/response-error");

const hash = `0x${"8f3a".repeat(16)}`;
const detail = (over = {}) => ({
  id: "0190f000-0000-7000-8000-000000000001",
  contractName: "Escrow",
  network: "sepolia",
  status: "pending",
  stage: "submitted",
  failureReason: null,
  failureDetailCode: null,
  errorMessage: null,
  txHash: hash,
  registrySyncStatus: null,
  createdAt: "2026-12-10T14:32:01.000Z",
  valueWei: "0",
  maxCostWei: "20000000000000000",
  signedAt: null,
  submittedAt: null,
  confirmedAt: null,
  failedAt: null,
  unknownAt: null,
  registrySyncError: null,
  transaction: null,
  ...over,
});

const noop = () => {};
const list = (props) =>
  renderToStaticMarkup(
    createElement(DeploymentsView, {
      orgSlug: "acme",
      projectId: "p1",
      error: null,
      onRetry: noop,
      ...props,
    }),
  );
const page = (data, error = null) =>
  renderToStaticMarkup(
    createElement(DeploymentDetailView, {
      orgSlug: "acme",
      projectId: "p1",
      data,
      error,
      onRefresh: noop,
    }),
  );
const show = (over) => page(parseDetail(detail(over)));
const apiError = (status) =>
  new ApiResponseError(
    { status, code: "PLATFORM_NOT_FOUND", detail: "Deployment not found.", correlationId: "c1" },
    new globalThis.Response(null, { status }),
  );

const unknown = { status: "unknown", stage: null, unknownAt: "2026-12-10T14:40:00.000Z" };

test("[AC-M2.3.F01-01] the list shows every status, a link to each attempt and no full hash", () => {
  const items = [
    detail(),
    detail({ id: "d2", status: "confirmed", stage: null }),
    detail({ id: "d3", status: "failed", stage: null, failureReason: "reverted" }),
    detail({ id: "d4", ...unknown }),
  ];
  const html = list({ data: parsePage({ items, nextCursor: null }) });
  for (const label of ["Pending", "Confirmed", "Failed", "Unknown / Reconciliation Needed"]) {
    assert.ok(html.includes(label), label);
  }
  assert.match(html, /href="\/orgs\/acme\/projects\/p1\/deployments\/d4"/);
  assert.match(html, /0x8f3a…8f3a/);
  assert.doesNotMatch(html, new RegExp(hash));
  assert.doesNotMatch(html, /\[object Object\]/);
  assert.match(html, /aria-label="View [^"]* deployment of [^"]*GMT/);
});

test("[AC-M2.3.F01-02] an empty project shows the empty state", () => {
  const html = list({ data: { items: [], nextCursor: null } });
  assert.match(html, /No deployments yet/);
});

test("[AC-M2.3.F01-03] an outsider gets not found, even over a cached result", () => {
  const cached = parseDetail(detail());
  for (const html of [
    page(undefined, apiError(404)),
    page(cached, apiError(404)),
    list({ data: undefined, error: apiError(404) }),
  ]) {
    assert.match(html, /Not found or no access/);
    assert.doesNotMatch(html, /Escrow/);
  }
});

test("[AC-M2.3.F01-04] a failed refresh keeps the last result and says so", () => {
  const html = page(parseDetail(detail()), apiError(503));
  assert.match(html, /Could not refresh/);
  assert.match(html, /Deployment submitted/);
});

test("[AC-M2.2.F02-01] Unknown shows the reconciliation note and is never worded as Failed", () => {
  const html = show(unknown);
  assert.match(html, /Unknown \/ Reconciliation Needed/);
  assert.match(html, /Reconcile the transaction hash and receipt before starting another/);
  assert.match(html, /Recheck transaction status/);
  assert.doesNotMatch(html, />Failed<|Deployment failed|data-state="failed"|Retry/);
});

test("[AC-M2.2.F02-02] pending stages show the exact stage", () => {
  assert.match(show({ stage: "queued" }), /Nothing has been sent to the network yet/);
  assert.match(show({ stage: "submitted" }), /waiting to be included in a block/);
  assert.match(show({ stage: "confirming" }), /waiting for confirmations/);
});

test("[AC-M2.2.F02-03] confirmed shows receipt evidence, required confirmations and the fee", () => {
  const html = show({
    status: "confirmed",
    stage: null,
    registrySyncStatus: "registered",
    confirmedAt: "2026-12-10T14:32:47.000Z",
    transaction: {
      signerAddress: `0x${"4c".repeat(20)}`,
      blockNumber: "7842051",
      confirmations: "260",
      receiptStatus: "success",
      gasUsed: "612480",
      effectiveGasPriceWei: "20100000000",
      feeWei: "12310848000000000",
      receiptAt: "2026-12-10T14:32:23.000Z",
    },
  });
  assert.match(html, /Deployment confirmed/);
  assert.match(html, /260 \(2 required\)/);
  assert.match(html, /20\.1 gwei/);
  assert.match(html, /0\.012310848 ETH/);
  assert.match(html, /Open Contract Registry/);
  assert.doesNotMatch(html, /Refresh status/);
});

test("[AC-M2.2.F02-04] a failed attempt shows its reason and no registry link", () => {
  const html = show({
    status: "failed",
    stage: null,
    failureReason: "reverted",
    errorMessage: "<b>Arbiter required</b>",
  });
  assert.match(html, /Transaction reverted/);
  assert.match(html, /&lt;b&gt;Arbiter required/);
  assert.match(html, /Not registered/);
  assert.doesNotMatch(html, /Open Contract Registry/);
  const blocked = show({ status: "failed", stage: null, failureReason: "blocked_before_signing" });
  assert.match(blocked, /No transaction was sent/);
});

test("[AC-M2.2.F02-05] polling stops only at a final result", () => {
  assert.equal(isFinal(detail()), false);
  assert.equal(isFinal(detail(unknown)), false);
  assert.equal(isFinal(detail({ status: "confirmed", registrySyncStatus: "sync_pending" })), false);
  assert.equal(isFinal(detail({ status: "confirmed", registrySyncStatus: "registered" })), true);
  assert.equal(isFinal(detail({ status: "failed" })), true);
});

test("[AC-M2.3.F01-05] an unexpected response shape is refused, not rendered", () => {
  for (const over of [{ status: "Pending" }, { valueWei: "1.5" }, { transaction: {} }]) {
    assert.throws(() => parseDetail(detail(over)), UnreadableDeploymentError);
  }
  assert.equal(formatGwei("1000000000000000000001"), "1000000000000.000000001 gwei");
});

test("[AC-#215-01] the list shows status, target and sort controls with the chosen values", () => {
  const html = list({
    data: parsePage({ items: [detail()], nextCursor: null }),
    filters: { status: "failed", network: "sepolia", sort: "oldest" },
    onFilters: noop,
  });
  assert.match(html, /aria-label="Filter deployments"/);
  assert.match(html, /<option value="failed" selected="">Failed<\/option>/);
  assert.match(html, /<option value="sepolia" selected="">Sepolia Testnet<\/option>/);
  assert.match(html, /<option value="oldest" selected="">Oldest first<\/option>/);
});

test("[AC-#215-02] filters with no match say so and keep the controls; no filters keeps the plain empty state", () => {
  const empty = { items: [], nextCursor: null };
  const filtered = list({
    data: empty,
    filters: { status: "failed", sort: "newest" },
    onFilters: noop,
  });
  assert.match(filtered, /No deployments match these filters/);
  assert.match(filtered, /Filter deployments/);
  const plain = list({ data: empty, onFilters: noop });
  assert.match(plain, /No deployments yet/);
  assert.doesNotMatch(plain, /Filter deployments/);
});

test("[AC-#215-03] the status history lists only what happened, oldest first", () => {
  const history = statusHistory(
    parseDetail(
      detail({
        status: "confirmed",
        stage: null,
        signedAt: "2026-12-10T14:32:03.000Z",
        submittedAt: "2026-12-10T14:32:05.000Z",
        confirmedAt: "2026-12-10T14:32:47.000Z",
        transaction: {
          signerAddress: `0x${"4c".repeat(20)}`,
          blockNumber: "1",
          confirmations: "2",
          receiptStatus: "success",
          gasUsed: "1",
          effectiveGasPriceWei: "1",
          feeWei: "1",
          receiptAt: "2026-12-10T14:32:23.000Z",
        },
      }),
    ),
  );
  assert.deepEqual(
    history.map((entry) => entry.label),
    ["Prepared", "Signed", "Submitted", "Mined", "Confirmed"],
  );
  // Out-of-order data is still shown in time order, and a missing moment is not invented.
  const odd = statusHistory(
    parseDetail(detail({ failedAt: "2026-12-10T14:00:00.000Z", submittedAt: null })),
  );
  assert.deepEqual(
    odd.map((entry) => entry.label),
    ["Failed", "Prepared"],
  );
  assert.match(show({ signedAt: "2026-12-10T14:32:03.000Z" }), /Signed/);
});

test("[AC-#215-04] changing one filter keeps the others, clears on All, and returns to page 1", () => {
  const start = { status: "failed", network: "sepolia", sort: "newest" };
  assert.deepEqual(withFilter(start, { sort: "oldest" }), {
    status: "failed",
    network: "sepolia",
    sort: "oldest",
  });
  assert.deepEqual(withFilter(start, { status: "" }), { network: "sepolia", sort: "newest" });
  assert.deepEqual(withFilter(start, { network: "" }), { status: "failed", sort: "newest" });
  // A value the API does not know is dropped, never sent.
  assert.deepEqual(withFilter(start, { status: "bogus" }), { network: "sepolia", sort: "newest" });
  assert.deepEqual(firstPageOf(start), { filters: start, cursors: [] });
});

test("[AC-209] DeploymentsView renders New deployment link to /deployments/new", () => {
  const html = list({ data: parsePage({ items: [], nextCursor: null }) });
  assert.match(html, /href="\/orgs\/acme\/projects\/p1\/deployments\/new"/);
  assert.match(html, /New deployment/);
});
