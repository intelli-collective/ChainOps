// C-009 contract suite: Slither and Policy stage calls (ADR-026 rule 13, TST-11).
// Runs against the stand-in now; the real side is added by T-M4-003 / T-M4-005.
import type { CommitSha, m1, m4, PipelineConfigVersionId } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  allowedPolicyResult,
  cleanSlitherResult,
  m4Runs,
  StageServiceStandIn,
} from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type StageService = m4.StageService;

const ctx = userCtx(fx.user.developer.id);
// The stand-in never touches the sandbox; the real side gets one from M1's stand-in.
const sandbox = {} as m1.RunSandbox;

const evidence: m1.RunEvidence = {
  runId: m4Runs.r128,
  projectId: fx.project.chainVault.id,
  runNumber: 128,
  branch: "main",
  commitSha: "0".repeat(40) as CommitSha,
  trigger: "push",
  triggeredByUserId: fx.user.developer.id,
  githubPusherLogin: null,
  configVersionId: "019ae000-0000-7000-8000-000000450001" as PipelineConfigVersionId,
  build: { status: "passed", compilerVersions: ["0.8.28"] },
  tests: { status: "passed", passed: 12, failed: 0 },
  artifacts: [],
  toolVersions: {},
  buildVariableNames: [],
};

const stageContract = defineContractSuite<StageService>("StageService", (stages) => {
  it("[C-009] runSlither returns a scan result with finding counts", async () => {
    const result = await stages().runSlither(ctx, sandbox, evidence);
    expect(result.status).toMatch(/^(succeeded|failed)$/);
    expect(Object.keys(result.findingCounts).sort()).toEqual([
      "high",
      "informational",
      "low",
      "medium",
      "optimization",
    ]);
  });

  it("[C-009] runSlither is idempotent per run", async () => {
    const service = stages();
    const first = await service.runSlither(ctx, sandbox, evidence);
    expect(await service.runSlither(ctx, sandbox, evidence)).toEqual(first);
  });

  it("[C-009] evaluatePolicy binds a policy version and returns a decision", async () => {
    const service = stages();
    const scan = await service.runSlither(ctx, sandbox, evidence);
    const result = await service.evaluatePolicy(ctx, { evidence, scanId: scan.scanId });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.decision).toMatch(/^(allowed|review_required|blocked)$/);
    expect(result.value.policyVersion).toBeGreaterThanOrEqual(1);
  });

  it("[C-009] evaluatePolicy is idempotent per run", async () => {
    const service = stages();
    const input = { evidence, scanId: cleanSlitherResult.scanId };
    const first = await service.evaluatePolicy(ctx, input);
    expect(await service.evaluatePolicy(ctx, input)).toEqual(first);
  });
});

stageContract("stand-in", () => new StageServiceStandIn());

it("[C-009] stand-in returns the configured answers", async () => {
  const blocked = { ...allowedPolicyResult, decision: "blocked" as const };
  const stages = new StageServiceStandIn({
    slither: {
      ...cleanSlitherResult,
      findingCounts: { ...cleanSlitherResult.findingCounts, high: 2 },
    },
    policy: { ok: true, value: blocked },
  });
  expect((await stages.runSlither(ctx, sandbox, evidence)).findingCounts.high).toBe(2);
  expect(await stages.evaluatePolicy(ctx, { evidence, scanId: cleanSlitherResult.scanId })).toEqual(
    {
      ok: true,
      value: blocked,
    },
  );
  expect(stages.calls.map((call) => call.method)).toEqual(["runSlither", "evaluatePolicy"]);
});
