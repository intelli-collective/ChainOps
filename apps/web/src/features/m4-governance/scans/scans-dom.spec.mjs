import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { URL } from "node:url";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const at = (path) => new URL(path, import.meta.url).href;
const replaced = {
  "next/link": at("../approvals/test-link.mjs"),
  "next/image": at("../../m1-pipeline/runs/test-image-stub.mjs"),
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (replaced[specifier]) return { url: replaced[specifier], shortCircuit: true };
    // The M1 tab strip is imported through its index, whose relative imports have no extension.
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
const { ScansView } = await import("./scans-screen.tsx");
const { ScanDetailView } = await import("./scan-detail-screen.tsx");
const { FindingView } = await import("./finding-screen.tsx");
const { ApiResponseError } = await import("#api/response-error");

const base = {
  orgSlug: "chainops-team",
  projectId: "project",
  retry() {},
  policyFilter: "all",
  onPolicyFilter() {},
  search: "",
  onSearch() {},
};
const counts = { high: 1, medium: 0, low: 2, informational: 1, optimization: 0 };
const scan = (overrides) => ({
  scanId: "0190f000-0000-7000-8000-000000000001",
  runId: "r",
  status: "succeeded",
  failureReason: null,
  findingCounts: counts,
  slitherVersion: "0.11.6",
  finishedAt: "2026-12-18T10:00:00.000Z",
  runNumber: 130,
  branch: "main",
  commitSha: "b74a1d0aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  startedAt: "2026-12-18T09:59:00.000Z",
  policy: null,
  changes: null,
  ...overrides,
});
const finding = (overrides) => ({
  ordinal: 1,
  detector: "reentrancy-eth",
  severity: "high",
  confidence: "medium",
  title: "Reentrancy vulnerability",
  description: "Reentrancy in Escrow.refund()",
  file: "contracts/Escrow.sol",
  line: 128,
  contract: "Escrow",
  functionSignature: "refund(uint256)",
  origin: "project",
  fingerprint: "ab12cd34ef567890".repeat(4),
  ...overrides,
});

test("[AC-M4.1.F02-02] the list shows run, revision, counts and links to the scan", () => {
  const out = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: [scan({}), scan({ scanId: "s2", status: "failed", failureReason: "timeout" })],
      filter: "all",
      onFilter() {},
      error: undefined,
    }),
  );
  assert.match(out, /Run #130/);
  assert.match(out, /b74a1d0 · main/);
  assert.match(out, /1 H · 0 M · 2 L/);
  assert.match(out, /href="[^"]*security\/scans\/0190f000-0000-7000-8000-000000000001"/);
  // A failed scan shows no counts, never "0 H".
  assert.equal((out.match(/0 H · 0 M · 0 L/g) ?? []).length, 0);
});

test("[AC-M4.1.F02-02] the list has an empty state and a loading state", () => {
  const empty = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: [],
      filter: "all",
      onFilter() {},
      error: undefined,
    }),
  );
  assert.match(empty, /No scans found/);
  const loading = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: undefined,
      filter: "all",
      onFilter() {},
      error: undefined,
    }),
  );
  assert.match(loading, /Loading scans/);
});

test("[AC-M4.1.F02-02] an outsider's 404 shows not found, not an error", () => {
  const error = new ApiResponseError(undefined, new globalThis.Response(null, { status: 404 }));
  const out = renderToStaticMarkup(
    createElement(ScanDetailView, {
      ...base,
      scan: undefined,
      findings: undefined,
      severity: "all",
      onSeverity() {},
      error,
    }),
  );
  assert.match(out, /Scan not found/);
});

test("[AC-M4.1.F02-01] the detail lists findings with severity, location and a link", () => {
  const out = renderToStaticMarkup(
    createElement(ScanDetailView, {
      ...base,
      scan: scan({}),
      findings: [
        finding({}),
        finding({ ordinal: 2, severity: "low", title: "Naming", line: null }),
      ],
      severity: "all",
      onSeverity() {},
      error: undefined,
    }),
  );
  assert.match(out, /Security Scan · Run #130/);
  assert.match(out, /1 High/);
  assert.match(out, /Escrow\.sol:128/);
  assert.match(out, /findings\/1"/);
  assert.match(out, /All severities/);
});

test("[AC-M4.1.F02-03] a scan with no findings shows an empty state; a failed scan is not clean", () => {
  const zero = { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 };
  const clean = renderToStaticMarkup(
    createElement(ScanDetailView, {
      ...base,
      scan: scan({ findingCounts: zero }),
      findings: [],
      severity: "all",
      onSeverity() {},
      error: undefined,
    }),
  );
  assert.match(clean, /No findings/);
  const failed = renderToStaticMarkup(
    createElement(ScanDetailView, {
      ...base,
      scan: scan({ status: "failed", failureReason: "timeout", findingCounts: zero }),
      findings: undefined,
      severity: "all",
      onSeverity() {},
      error: undefined,
    }),
  );
  assert.match(failed, /did not complete/);
  assert.doesNotMatch(failed, /No findings/);
});

test("[AC-M4.1.F02-01] a filtered severity with no matches says so", () => {
  const out = renderToStaticMarkup(
    createElement(ScanDetailView, {
      ...base,
      scan: scan({}),
      findings: [],
      severity: "medium",
      onSeverity() {},
      error: undefined,
    }),
  );
  assert.match(out, /No findings at this severity/);
});

test("[AC-M4.1.F02-01] the finding shows its code location and renders scanner text as text", () => {
  const out = renderToStaticMarkup(
    createElement(FindingView, {
      ...base,
      scanId: "s",
      data: {
        scan: scan({}),
        finding: finding({
          title: "<img src=x onerror=alert(1)>",
          description: "<script>x()</script>",
        }),
      },
      error: undefined,
    }),
  );
  assert.match(out, /contracts\/Escrow\.sol/);
  assert.match(out, /128/);
  assert.match(out, /refund\(uint256\)/);
  assert.doesNotMatch(out, /<img src=x/);
  assert.doesNotMatch(out, /<script>/);
  assert.match(out, /&lt;script&gt;/);
});

const ref = (runNumber, scanId) => ({
  scanId,
  runNumber,
  commitSha: "b74a1d0aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  startedAt: "2026-12-18T09:59:00.000Z",
});
const findingPage = (tracking) =>
  renderToStaticMarkup(
    createElement(FindingView, {
      ...base,
      scanId: "s",
      data: { scan: scan({}), finding: finding({}), tracking },
      error: undefined,
    }),
  );

test("[AC-#222] a fixed finding shows its state, where it was fixed and its history", () => {
  const out = findingPage({
    presence: "fixed",
    firstSeen: ref(128, "a"),
    lastSeen: ref(129, "b"),
    fixedIn: ref(130, "c"),
    history: [
      { ...ref(130, "c"), event: "fixed" },
      { ...ref(129, "b"), event: "reappeared" },
    ],
  });
  assert.match(out, /Fixed in run #130 · last reported in run #129/);
  assert.match(out, /History on main/);
  assert.match(out, /data-variant="outlined"[^>]*>Fixed</);
  assert.match(out, /Came back/);
});

test("[AC-#222] a still present finding says so, and an untracked one is not called new", () => {
  const present = findingPage({
    presence: "still_present",
    firstSeen: ref(128, "a"),
    lastSeen: ref(130, "c"),
    fixedIn: null,
    history: [{ ...ref(130, "c"), event: "still_present" }],
  });
  assert.match(present, /Still present in the latest main scan, run #130/);
  const untracked = findingPage(null);
  assert.match(untracked, /Not tracked/);
  assert.doesNotMatch(untracked, /History on main|>New</);
});

test("[#220] an unknown finding shows not found", () => {
  const error = new ApiResponseError(undefined, new globalThis.Response(null, { status: 404 }));
  const out = renderToStaticMarkup(
    createElement(FindingView, { ...base, scanId: "s", data: undefined, error }),
  );
  assert.match(out, /Finding not found/);
});

const evaluation = (overrides) => ({
  policyEvaluationId: "e1",
  decision: "blocked",
  reasons: ["1 high severity finding: the policy blocks high findings."],
  trigger: "stage",
  evaluatedAt: "2026-12-18T10:01:00.000Z",
  policyVersion: 3,
  requireHumanApproval: true,
  blockOnSeverities: ["high"],
  reviewOnSeverities: ["medium"],
  supersedesEvaluationId: null,
  ...overrides,
});
const policy = (overrides) => ({
  current: {
    ...evaluation({}),
    rules: [
      { kind: "block", severity: "high", count: 1, triggered: true },
      { kind: "review", severity: "medium", count: 0, triggered: false },
    ],
  },
  earlier: [],
  evidence: {
    runId: "r",
    scanId: "s",
    commitSha: "b74a1d0aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    branch: "main",
    scanStatus: "succeeded",
    findingCounts: counts,
    slitherVersion: "0.11.6",
  },
  ...overrides,
});
const detail = (props) =>
  renderToStaticMarkup(
    createElement(ScanDetailView, {
      ...base,
      scan: scan({}),
      findings: [finding({})],
      policy: undefined,
      comparison: undefined,
      severity: "all",
      onSeverity() {},
      error: undefined,
      ...props,
    }),
  );

test("[AC-M4.3.F02-04] the list shows the policy result, or says the run was not evaluated", () => {
  const out = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: [
        scan({
          policy: {
            decision: "blocked",
            policyVersion: 3,
            evaluatedAt: "2026-12-18T10:01:00.000Z",
          },
        }),
        scan({ scanId: "s2" }),
      ],
      filter: "all",
      onFilter() {},
      error: undefined,
    }),
  );
  assert.match(out, /Blocked/);
  // A run with no evaluation shows text in the cell; the filter menu's own options do not count.
  assert.match(out, /<span class="[^"]*">Not evaluated<\/span>/);
  assert.equal((out.match(/<span class="[^"]*">Not evaluated<\/span>/g) ?? []).length, 1);
});

test("[#538] the list shows what changed, and never calls a missing comparison 'no changes'", () => {
  const out = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: [
        scan({ changes: { baselineScanId: "b", added: 2, persistent: 3, fixed: 1 } }),
        scan({ scanId: "s2" }),
        scan({ scanId: "s3", status: "failed", failureReason: "timeout" }),
      ],
      filter: "all",
      onFilter() {},
      error: undefined,
    }),
  );
  assert.match(out, /2 new · 1 fixed/);
  assert.match(out, /Nothing to compare/);
  assert.doesNotMatch(out, /0 new · 0 fixed/);
});

test("[#538] the list has a search box and a policy result filter, without visible labels", () => {
  const out = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: [scan({})],
      filter: "all",
      onFilter() {},
      search: "main",
      error: undefined,
    }),
  );
  assert.match(out, /role="search"/);
  assert.match(out, /placeholder="Search runs or commits…"/);
  assert.match(out, /aria-label="Policy result"/);
  assert.match(out, /All policy results/);
  assert.match(out, /Not evaluated<\/option>/);
  // The Figma controls describe themselves: no Search button, no Clear button, no text labels.
  assert.doesNotMatch(out, /<button[^>]*>\s*Search/);
  assert.doesNotMatch(out, />Clear</);
  assert.doesNotMatch(out, /<label>\s*(Search|Policy result|Status)/);
  // Status comes before policy result.
  assert.ok(out.indexOf('aria-label="Status"') < out.indexOf('aria-label="Policy result"'));
});

test("[#538] the list follows the Figma layout: back button, column order, footnote, pagination", () => {
  const out = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: [scan({}), scan({ scanId: "s2" })],
      total: 40,
      page: 2,
      pageSize: 15,
      previous() {},
      first() {},
      next() {},
      last() {},
      filter: "all",
      onFilter() {},
      error: undefined,
    }),
  );
  assert.match(out, /aria-label="Back to the project"/);
  const headers = [...out.matchAll(/<th scope="col">([^<]*)<\/th>/g)].map((match) => match[1]);
  assert.deepEqual(headers, [
    "Pipeline run",
    "Status",
    "Revision",
    "Findings",
    "Policy result",
    "vs previous scan",
    "Scanned (local)",
  ]);
  // The footnote follows the table; the count and the pager follow it.
  assert.ok(out.indexOf("</table>") < out.indexOf("have no scan."));
  assert.ok(out.indexOf("have no scan.") < out.indexOf("Showing 16–17 of 40 scans"));
  assert.match(out, /Results per page:/);
  assert.match(out, /Page 2 of 3/);
  for (const label of ["First page", "Previous page", "Next page", "Last page"]) {
    assert.match(out, new RegExp(`aria-label="${label}"`));
  }
  assert.doesNotMatch(out, /aria-label="Next page" disabled/);
});

test("[#538] on the only page the first, previous, next and last buttons are disabled", () => {
  const out = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: [scan({})],
      total: 1,
      filter: "all",
      onFilter() {},
      error: undefined,
    }),
  );
  assert.match(out, /Showing 1–1 of 1 scan</);
  assert.match(out, /Page 1 of 1/);
  for (const label of ["First page", "Previous page", "Next page", "Last page"]) {
    assert.match(out, new RegExp(`aria-label="${label}" disabled`));
  }
});

test("[AC-M4.3.F02-04] the policy panel shows decision, version, reasons, rules and evidence", () => {
  const out = detail({ policy: policy({}) });
  assert.match(out, /Release policy/);
  assert.match(out, /Policy version 3/);
  assert.match(out, /1 high severity finding: the policy blocks high findings\./);
  assert.match(out, /Block high findings/);
  assert.match(out, /Triggered/);
  assert.match(out, /Not triggered/);
  assert.match(out, /commit b74a1d0 on main/);
});

test("[AC-M4.3.F02-04] earlier evaluations are listed under the current one", () => {
  const out = detail({
    policy: policy({
      earlier: [evaluation({ policyEvaluationId: "e0", decision: "allowed", reasons: [] })],
    }),
  });
  assert.match(out, /1 earlier evaluation/);
  assert.match(out, /No reasons recorded/);
});

test("[#538] a run with no policy evaluation says so, and a failed scan shows no rule outcomes", () => {
  assert.match(detail({ policy: null }), /Not evaluated\. This run has no policy decision yet/);
  const failed = detail({
    scan: scan({ status: "failed", failureReason: "timeout" }),
    policy: policy({
      current: { ...evaluation({}), rules: null },
    }),
  });
  assert.match(failed, /did not complete, so there are no finding counts/);
  assert.doesNotMatch(failed, /Policy rules/);
});

const compared = (overrides) => ({
  scanId: "s",
  ordinal: 1,
  fingerprint: "ff00ee11dd22cc33".repeat(4),
  detector: "reentrancy-eth",
  severity: "high",
  title: "Reentrancy vulnerability",
  file: "contracts/Escrow.sol",
  line: 128,
  contract: "Escrow",
  occurrences: 1,
  ...overrides,
});

test("[#538] the changes panel lists new, fixed and still present findings with identifiers", () => {
  const out = detail({
    comparison: {
      comparable: true,
      caveats: ["slither_version_changed"],
      baseline: {
        scanId: "b",
        runNumber: 129,
        branch: "main",
        commitSha: "a1b2c3d4".padEnd(40, "0"),
        startedAt: "2026-12-17T09:00:00.000Z",
      },
      added: [compared({})],
      persistent: [compared({ ordinal: 2, title: "Unchecked transfer" })],
      fixed: [compared({ scanId: "b", ordinal: 3, title: "Old issue" })],
    },
  });
  assert.match(out, /Compared with Run #129/);
  assert.match(out, /New \(1\)/);
  assert.match(out, /Fixed \(1\)/);
  assert.match(out, /Still present \(1\)/);
  assert.match(out, /reentrancy-eth · ff00ee11/);
  assert.match(out, /Slither was updated between the two scans/);
  // A fixed finding links to the scan it was read from.
  assert.match(out, /scans\/b\/findings\/3/);
});

test("[AC-M4.2.F01-04] a scan that cannot be compared says why instead of showing no changes", () => {
  const out = detail({ comparison: { comparable: false, reason: "scan_not_succeeded" } });
  assert.match(out, /did not complete, so it cannot be compared/);
  assert.doesNotMatch(out, /New \(/);
  assert.match(
    detail({ comparison: { comparable: false, reason: "no_baseline" } }),
    /no earlier succeeded scan on this branch/,
  );
});

test("[#538] the finding page shows its identifier and fingerprint as text", () => {
  const out = renderToStaticMarkup(
    createElement(FindingView, {
      ...base,
      scanId: "s",
      data: { scan: scan({}), finding: finding({ title: "<img src=x onerror=alert(1)>" }) },
      error: undefined,
    }),
  );
  assert.match(out, /reentrancy-eth · ab12cd34/);
  assert.match(out, /<code>(ab12cd34ef567890){4}<\/code>/);
  assert.doesNotMatch(out, /<img src=x/);
});

test("[#538] the scan and finding pages have the back button and the full breadcrumb", () => {
  const scanPage = detail({});
  assert.match(scanPage, /aria-label="Back to security scans"/);
  assert.match(scanPage, />Security<\/a>/);
  assert.match(scanPage, />Scans<\/a>/);
  assert.match(scanPage, /aria-current="page">Run #130</);
  const findingPage = renderToStaticMarkup(
    createElement(FindingView, {
      ...base,
      scanId: "s",
      data: { scan: scan({}), finding: finding({ title: "Reentrancy" }) },
      error: undefined,
    }),
  );
  assert.match(findingPage, /aria-label="Back to the scan"/);
  assert.match(findingPage, />Run #130<\/a>/);
  assert.match(findingPage, /aria-current="page">Reentrancy</);
});

test("[#538] the pager is disabled while the last page is being fetched", () => {
  const out = renderToStaticMarkup(
    createElement(ScansView, {
      ...base,
      scans: [scan({})],
      total: 40,
      page: 1,
      next() {},
      last() {},
      busy: true,
      filter: "all",
      onFilter() {},
      error: undefined,
    }),
  );
  for (const label of ["First page", "Previous page", "Next page", "Last page"]) {
    assert.match(out, new RegExp(`aria-label="${label}" disabled`));
  }
});
