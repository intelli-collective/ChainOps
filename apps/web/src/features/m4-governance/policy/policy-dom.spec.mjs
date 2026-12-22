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
const { ApiResponseError } = await import("../../../lib/api/api-response-error.ts");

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

test("[AC-M4.3.F02-02] review required on main points to Approvals and is not shown as approved", () => {
  const out = html({
    evaluation: evaluation({
      decision: "review_required",
      reasons: ["2 medium severity findings: the policy requires review for medium findings."],
      findingCounts: { high: 0, medium: 2, low: 0, informational: 0, optimization: 0 },
    }),
  });
  assert.match(out, /Outcome: Review required/);
  assert.match(out, /requires review for medium findings/);
  assert.match(out, /View approvals/);
  assert.doesNotMatch(out, /Approved automatically/);
});

test("[AC-M4.3.F02-01] the approval line states what the policy asks, not the run's state", () => {
  const out = html({ evaluation: evaluation({ decision: "allowed", reasons: [] }) });
  assert.match(out, /Approval under this policy: Human approval/);
  assert.doesNotMatch(out, /Next:/);
});

test("[AC-M4.3.F02-01] a run off main is never sent to approval", () => {
  const out = html({
    run: { ...props.run, branch: "feature/x" },
    evaluation: evaluation({ decision: "allowed", reasons: [] }),
  });
  assert.match(out, /only runs on main are approved or deployed/);
  assert.doesNotMatch(out, /View approvals/);
});

test("[AC-M4.3.F02-01] allowed with human approval off is approved automatically for Local Hardhat", () => {
  const out = html({
    evaluation: evaluation({ decision: "allowed", reasons: [], requireHumanApproval: false }),
  });
  assert.match(out, /Approved automatically for Local Hardhat only/);
  assert.doesNotMatch(out, /View approvals/);
});

test("[AC-M4.3.F02-04] the version, time and tool versions are shown with the decision", () => {
  const out = html({ evaluation: evaluation() });
  assert.match(out, /Policy v3/);
  assert.match(out, /Evaluated/);
  assert.match(out, /Slither 0\.11\.6/);
  assert.match(out, /solc 0\.8\.28/);
});

test("[AC-M4.3.F02-04] a run that cannot be read is shown as not found, not as a decision", () => {
  const out = html({
    run: undefined,
    evaluation: undefined,
    error: new ApiResponseError(undefined, { status: 404 }),
  });
  assert.match(out, /Policy decision is not available/);
  assert.doesNotMatch(out, /Outcome:/);
});

test("[AC-M4.3.F02-04] a failed load is an error with a retry, never an allowed decision", () => {
  const out = html({ run: undefined, evaluation: undefined, error: new Error("network") });
  assert.match(out, /could not be loaded/);
  assert.match(out, /Try again/);
  assert.doesNotMatch(out, /Outcome:/);
});
