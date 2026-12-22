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

const base = { orgSlug: "chainops-team", projectId: "project", retry() {} };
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

test("[#220] an unknown finding shows not found", () => {
  const error = new ApiResponseError(undefined, new globalThis.Response(null, { status: 404 }));
  const out = renderToStaticMarkup(
    createElement(FindingView, { ...base, scanId: "s", data: undefined, error }),
  );
  assert.match(out, /Finding not found/);
});
