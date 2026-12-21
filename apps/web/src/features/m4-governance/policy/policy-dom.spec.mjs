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
const { RunPolicyView } = await import("./run-policy-screen.tsx");

const props = {
  orgSlug: "chainops-team",
  projectId: "project",
  runNumber: 130,
  run: { runId: "r", branch: "main", commitSha: "b74a1d0".padEnd(40, "0") },
  error: null,
  retry() {},
};
const evaluation = (overrides) => ({
  policyEvaluationId: "e",
  decision: "blocked",
  reasons: ["1 high severity finding: the policy blocks high findings."],
  policyVersion: 3,
  blockOnSeverities: ["high"],
  reviewOnSeverities: ["medium"],
  requireHumanApproval: true,
  evaluatedAt: "2026-12-21T10:00:00.000Z",
  compilerVersions: ["0.8.28"],
  tests: { passed: 24, failed: 0 },
  findingCounts: { high: 1, medium: 0, low: 3, informational: 0, optimization: 0 },
  slitherVersion: "0.11.6",
  ...overrides,
});
const html = (extra) => renderToStaticMarkup(createElement(RunPolicyView, { ...props, ...extra }));

test("[AC-M4.3.F02-03] a blocked run shows the rule that blocked it and no approval link", () => {
  const out = html({ evaluation: evaluation() });
  assert.match(out, /Outcome: Blocked/);
  assert.match(out, /the policy blocks high findings/);
  assert.match(out, /No high findings/);
  assert.match(out, /Not possible/);
  assert.doesNotMatch(out, /View approvals/);
});

test("[AC-M4.3.F02-01] an allowed main run still needs approval, not shown as approved", () => {
  const out = html({
    evaluation: evaluation({
      decision: "allowed",
      reasons: [],
      findingCounts: { high: 0, medium: 0, low: 2, informational: 0, optimization: 0 },
    }),
  });
  assert.match(out, /Outcome: Allowed/);
  assert.match(out, /Required/);
  assert.match(out, /View approvals/);
  assert.doesNotMatch(out, /Approved automatically/);
});

test("[AC-M4.3.F02-04] no evaluation is never shown as allowed", () => {
  const out = html({ evaluation: null });
  assert.match(out, /No policy decision/);
  assert.doesNotMatch(out, /Outcome:/);
});

test("[AC-M4.3.F02-01] the policy page is a tab of the run", () => {
  const out = html({ evaluation: evaluation() });
  assert.match(out, /aria-label="Run sections"/);
  const current = out.match(/<a[^>]*aria-current="page"[^>]*>Policy<\/a>/);
  assert.ok(current);
});
