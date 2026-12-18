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
const { RunFindingsView } = await import("./run-findings-screen.tsx");

const props = {
  orgSlug: "chainops-team",
  projectId: "project",
  runNumber: 128,
  retry() {},
  findings: [],
};
const counts = { high: 0, medium: 0, low: 1, informational: 0, optimization: 0 };
const scan = (overrides) => ({
  scanId: "s",
  runId: "r",
  status: "succeeded",
  failureReason: null,
  findingCounts: counts,
  slitherVersion: "0.11.6",
  finishedAt: "2026-12-18T10:00:00.000Z",
  ...overrides,
});
const html = (extra) =>
  renderToStaticMarkup(createElement(RunFindingsView, { ...props, ...extra }));

test("[AC-M4.1.F02-02] shows counts, findings and the Findings tab for a scan with findings", () => {
  const out = html({
    scan: scan({}),
    findings: [
      {
        ordinal: 1,
        detector: "naming-convention",
        severity: "low",
        confidence: "high",
        title: "Naming convention",
        description: "Function release() is not in mixedCase",
        file: "contracts/Escrow.sol",
        line: 42,
        contract: "Escrow",
        functionSignature: "release()",
        origin: "project",
      },
    ],
  });
  assert.match(out, /0 High/);
  assert.match(out, /1 Low/);
  assert.match(out, /Low · Naming convention/);
  assert.match(out, /Escrow\.sol:42/);
  assert.match(out, /aria-current="page"[^>]*>Findings</);
});

test("[AC-M4.1.F02-02] renders scanner text as text, never as markup", () => {
  const out = html({
    scan: scan({}),
    findings: [
      {
        ordinal: 1,
        detector: "x",
        severity: "low",
        confidence: "low",
        title: "<img src=x onerror=alert(1)>",
        description: "<script>alert(1)</script>",
        file: null,
        line: null,
        contract: null,
        functionSignature: null,
        origin: "unknown",
      },
    ],
  });
  assert.ok(!out.includes("<script>"));
  assert.ok(!out.includes("<img src=x"));
  assert.match(out, /&lt;script&gt;/);
});

test("[AC-M4.1.F02-02] a clean scan says so, and the four non-findings states never do", () => {
  const zero = { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 };
  assert.match(html({ scan: scan({ findingCounts: zero }) }), /found no issues/);
  for (const state of [
    { scan: null },
    { scan: scan({ status: "running", findingCounts: zero }) },
    { scan: scan({ status: "failed", failureReason: "tool_error", findingCounts: zero }) },
    { scan: undefined },
  ]) {
    assert.ok(!html(state).includes("found no issues"));
  }
  assert.match(html({ scan: null }), /No scan yet/);
  assert.match(
    html({ scan: scan({ status: "failed", failureReason: "tool_error", findingCounts: zero }) }),
    /not a clean result/,
  );
});
