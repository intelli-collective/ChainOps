import type { operations } from "@chainops/api-client";

export type PolicyEvaluation = NonNullable<
  operations["RunPolicyController_get"]["responses"][200]["content"]["application/json"]["evaluation"]
>;
type Severity = PolicyEvaluation["blockOnSeverities"][number];

export interface PolicyRow {
  readonly rule: string;
  readonly requirement: string;
  readonly result: string;
  readonly tone: "pass" | "review" | "blocked";
  readonly evidence: string;
  readonly source: string;
  readonly link: "run" | "findings" | "approvals" | null;
}

export const decisionLabels: Record<PolicyEvaluation["decision"], string> = {
  allowed: "Allowed",
  review_required: "Review required",
  blocked: "Blocked",
};

/** Only `main` runs that are not blocked enter approval (ADR-022 rule 3.2). */
export function nextStep(evaluation: PolicyEvaluation, branch: string): string {
  if (evaluation.decision === "blocked") return "None: a blocked run can't be approved or deployed";
  if (branch !== "main") return "None: only runs on main are approved or deployed";
  if (evaluation.decision === "allowed" && !evaluation.requireHumanApproval) {
    return "Approved automatically for Local Hardhat only";
  }
  return "Human approval";
}

function findingRow(evaluation: PolicyEvaluation, severity: Severity, blocks: boolean): PolicyRow {
  const count = evaluation.findingCounts?.[severity];
  const failed = count !== undefined && count > 0;
  return {
    rule: blocks
      ? `No ${severity} findings`
      : `${severity[0]?.toUpperCase()}${severity.slice(1)} findings`,
    requirement: blocks ? "Block if any" : "Review if any",
    result: count === undefined ? "Unknown" : !failed ? "Pass" : blocks ? "Blocked" : "Review",
    tone: count === undefined ? "review" : !failed ? "pass" : blocks ? "blocked" : "review",
    evidence: count === undefined ? "No scan counts" : `${count} ${severity}`,
    source: evaluation.slitherVersion ? `Slither ${evaluation.slitherVersion}` : "Slither",
    link: "findings",
  };
}

function approvalRow(evaluation: PolicyEvaluation, branch: string): PolicyRow {
  const next = nextStep(evaluation, branch);
  const required = next === "Human approval";
  return {
    rule: "Human approval",
    requirement: evaluation.requireHumanApproval
      ? "One approval by the PM or a listed Developer"
      : "Not required for Local Hardhat",
    result: required
      ? "Required"
      : evaluation.decision === "blocked"
        ? "Not possible"
        : "Not required",
    tone: required ? "review" : evaluation.decision === "blocked" ? "blocked" : "pass",
    evidence: next,
    source: `Policy v${evaluation.policyVersion}`,
    link: required ? "approvals" : null,
  };
}

/** Build and Test passed, or the Policy stage would not have run (ADR-026 rule 2). */
export function policyRows(evaluation: PolicyEvaluation, branch: string): PolicyRow[] {
  const { blockOnSeverities, reviewOnSeverities, compilerVersions, tests } = evaluation;
  return [
    {
      rule: "Build succeeds",
      requirement: "Required",
      result: "Pass",
      tone: "pass",
      evidence: compilerVersions.length ? `solc ${compilerVersions.join(", ")}` : "Compiled",
      source: "Build stage",
      link: "run",
    },
    {
      rule: "All tests pass",
      requirement: "Required",
      result: "Pass",
      tone: "pass",
      evidence: `${tests.passed} passed · ${tests.failed} failed`,
      source: "Test stage",
      link: "run",
    },
    ...blockOnSeverities.map((severity) => findingRow(evaluation, severity, true)),
    ...reviewOnSeverities
      .filter((severity) => !blockOnSeverities.includes(severity))
      .map((severity) => findingRow(evaluation, severity, false)),
    approvalRow(evaluation, branch),
  ];
}
