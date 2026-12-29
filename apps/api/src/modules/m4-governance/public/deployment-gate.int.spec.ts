// C-013 contract suite: deployment-gate query (ADR-022 rule 8, TST-11).
// One scenario-based suite runs against the stand-in and the real provider (#457).
import {
  GATE_DENIAL_REASON_VALUES,
  m4,
  type CallContext,
  type PolicyDecision,
  type RunId,
} from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import {
  seedApprovalFixtureRun,
  seedGovernanceRuns,
  setGovernanceFixtureArchived,
} from "../../../../test/support/m1/governance-runs.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ConsistencyError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { policyRulesSchema } from "../domain/policy-rules.schema.js";
import { policyEvaluations } from "../infra/tables/policy-evaluations.table.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";
import { runApprovals } from "../infra/tables/run-approvals.table.js";
import { runGovernance } from "../infra/tables/run-governance.table.js";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { DeploymentGateStandIn, m4Runs } from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type DeploymentGate = m4.DeploymentGate;

const ctx = userCtx(fx.user.developer.id);

interface Scenario {
  readonly gate: DeploymentGate;
  readonly approved: RunId; // approved by a human
  readonly nonMain: RunId; // no approval entry, not on main
}

const gateContract = defineContractSuite<Scenario>("DeploymentGate", (scenario) => {
  it("[C-013] allows an approved run on its target", async () => {
    const { gate, approved } = scenario();
    const result = await gate.checkRunForTarget(ctx, { runId: approved, targetNetwork: "sepolia" });
    expect(result).toMatchObject({
      ok: true,
      value: { allowed: true, approvalStatus: "approved", denialReasons: [] },
    });
  });

  it("[C-013] returns every applicable denial reason together", async () => {
    const { gate, nonMain } = scenario();
    const result = await gate.checkRunForTarget(ctx, { runId: nonMain, targetNetwork: "sepolia" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.allowed).toBe(false);
    const codes = result.value.denialReasons.map((reason) => reason.code);
    expect(codes).toContain("NOT_RELEASE_BRANCH");
    expect(codes.length).toBeGreaterThan(1);
  });

  it("[C-013] a run not in scope is not found", async () => {
    const result = await scenario().gate.checkRunForTarget(ctx, {
      runId: m4Runs.unknown,
      targetNetwork: "local_hardhat",
    });
    expect(result).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
  });
});

gateContract("stand-in", () => ({
  gate: new DeploymentGateStandIn()
    .allow(m4Runs.r128, "sepolia")
    .deny(m4Runs.r129, "sepolia", ["NO_APPROVAL_ENTRY", "NOT_RELEASE_BRANCH"]),
  approved: m4Runs.r128,
  nonMain: m4Runs.r129,
}));

// Acceptance (#113): the gate stand-in can return each denial reason.
it.each(GATE_DENIAL_REASON_VALUES)("[C-013] stand-in can deny with %s", async (reason) => {
  const gate = new DeploymentGateStandIn().deny(m4Runs.r128, "sepolia", [reason]);
  const result = await gate.checkRunForTarget(ctx, {
    runId: m4Runs.r128,
    targetNetwork: "sepolia",
  });
  expect(result).toMatchObject({
    ok: true,
    value: { allowed: false, denialReasons: [{ code: reason }] },
  });
});

it("[C-013] stand-in answers per target and records every query", async () => {
  const gate = new DeploymentGateStandIn()
    .allow(m4Runs.r128, "local_hardhat", { approvalSource: "system" })
    .deny(m4Runs.r128, "sepolia", ["AUTO_APPROVAL_LOCAL_ONLY"]);
  const local = await gate.checkRunForTarget(ctx, {
    runId: m4Runs.r128,
    targetNetwork: "local_hardhat",
  });
  const sepolia = await gate.checkRunForTarget(ctx, {
    runId: m4Runs.r128,
    targetNetwork: "sepolia",
  });
  expect(local).toMatchObject({ ok: true, value: { allowed: true, approvalSource: "system" } });
  expect(sepolia).toMatchObject({ ok: true, value: { allowed: false } });
  expect(gate.queries).toHaveLength(2);
});

describe("real provider on PostgreSQL 18", () => {
  const projectId = fx.project.chainVault.id;
  const systemCtx: CallContext = {
    ...ctx,
    actor: { kind: "system", component: "m1.run-executor" },
  };
  const rules = policyRulesSchema.parse({
    schemaVersion: 1,
    blockOnSeverities: ["high"],
    reviewOnSeverities: ["medium"],
    extraRules: [],
  });
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let gate: DeploymentGate;
  let governance: m4.GovernanceService;
  let runNumber = 13_000;
  let version = 0;
  let otherRunId = m4Runs.unknown;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    vi.stubEnv("CHAINOPS_COOKIE_SECURE", "auto");
    app = await createApi();
    db = app.get(DatabaseService);
    gate = app.get(m4.DEPLOYMENT_GATE);
    governance = app.get(m4.GOVERNANCE_SERVICE);
    await app.get(QueueService).start();
    otherRunId = await db.withTransaction(async (tx) => (await seedGovernanceRuns(tx)).other.runId);
  });
  afterAll(async () => {
    await app?.close();
    await database?.stop();
    vi.unstubAllEnvs();
  });

  /** Persisted evidence: stage evaluation + (optionally) the C-010 entry. */
  async function fixture(
    decision: PolicyDecision,
    requireHumanApproval: boolean,
    opts: { branch?: string; finalize?: boolean } = {},
  ) {
    const created = await db.withTransaction(async (tx) => {
      const run = await seedApprovalFixtureRun(tx, ++runNumber, {
        branch: opts.branch ?? "main",
        outcome: decision === "blocked" ? "policy_blocked" : "passed",
      });
      const [policy] = await tx
        .insert(policyVersions)
        .values({
          projectId,
          version: ++version,
          rules,
          requireHumanApproval,
          reevaluatePendingRequested: false,
          createdByUserId: fx.user.pm.id,
        })
        .returning();
      if (!policy) throw new Error("Missing policy fixture");
      const [evaluation] = await tx
        .insert(policyEvaluations)
        .values({
          ...run,
          policyVersionId: policy.id,
          decision,
          trigger: "stage",
          reasons: [],
        })
        .returning();
      if (!evaluation) throw new Error("Missing evaluation fixture");
      return { summary: { ...run, policyEvaluationId: evaluation.id }, policy, evaluation };
    });
    if (opts.finalize !== false) {
      await db.withTransaction((tx) =>
        governance.onRunFinalizedInTx(tx, systemCtx, created.summary),
      );
    }
    return created;
  }

  /** The #208 command is not merged: assemble its persisted shape directly (as C-011's test does). */
  async function humanDecision(
    runId: RunId,
    policyVersionId: (typeof policyVersions.$inferSelect)["id"],
    decision: "approved" | "rejected",
  ) {
    const decidedAt = new Date();
    await db.withTransaction(async (tx) => {
      await tx.insert(runApprovals).values({
        projectId,
        runId,
        source: "human",
        decision,
        reviewerUserId: fx.user.pm.id,
        isSelfApproval: false,
        reason: decision === "rejected" ? "Not ready" : null,
        policyVersionId,
        createdAt: decidedAt,
      });
      await tx
        .update(runGovernance)
        .set({ approvalSource: "human", approvalStatus: decision, decidedAt, rowVersion: 2 })
        .where(eq(runGovernance.runId, runId));
    });
    return decidedAt;
  }

  const ask = (runId: RunId, targetNetwork: m4.GateTarget, c: CallContext = ctx) =>
    gate.checkRunForTarget(c, { runId, targetNetwork });
  const codes = async (runId: RunId, target: m4.GateTarget) => {
    const result = await ask(runId, target);
    if (!result.ok) throw new Error(result.error.code);
    return result.value.denialReasons.map((reason) => reason.code);
  };

  gateContract("real", async () => {
    const human = await fixture("allowed", true);
    await humanDecision(human.summary.runId, human.policy.id, "approved");
    const nonMain = await fixture("allowed", true, { branch: "feature/x", finalize: false });
    return { gate, approved: human.summary.runId, nonMain: nonMain.summary.runId };
  });

  it("[AC-457-01] Approved/System allows Local only; Approved/Human allows both", async () => {
    const auto = await fixture("allowed", false);
    expect(await ask(auto.summary.runId, "local_hardhat")).toMatchObject({
      ok: true,
      value: {
        allowed: true,
        approvalSource: "system",
        approverUserId: null,
        policyVersion: auto.policy.version,
      },
    });
    const sepolia = await ask(auto.summary.runId, "sepolia");
    expect(sepolia).toMatchObject({
      ok: true,
      value: { allowed: false, approvalSource: "system" },
    });
    expect(await codes(auto.summary.runId, "sepolia")).toEqual(["AUTO_APPROVAL_LOCAL_ONLY"]);

    const human = await fixture("allowed", true);
    const decidedAt = await humanDecision(human.summary.runId, human.policy.id, "approved");
    for (const target of ["local_hardhat", "sepolia"] as const) {
      expect(await ask(human.summary.runId, target)).toMatchObject({
        ok: true,
        value: {
          allowed: true,
          approvalSource: "human",
          approverUserId: fx.user.pm.id,
          approvedAt: decidedAt.toISOString(),
          policyVersion: human.policy.version,
          denialReasons: [],
        },
      });
    }
  });

  it("[AC-457-01] Pending and Rejected block every target", async () => {
    const pending = await fixture("allowed", true);
    const rejected = await fixture("allowed", true);
    await humanDecision(rejected.summary.runId, rejected.policy.id, "rejected");
    for (const target of ["local_hardhat", "sepolia"] as const) {
      expect(await codes(pending.summary.runId, target)).toEqual(["APPROVAL_PENDING"]);
      expect(await codes(rejected.summary.runId, target)).toEqual(["APPROVAL_REJECTED"]);
    }
    const answer = await ask(rejected.summary.runId, "local_hardhat");
    expect(answer).toMatchObject({ ok: true, value: { approvedAt: null, approverUserId: null } });
  });

  it("[AC-457-01] a Human rejection after a System approval blocks both targets", async () => {
    const auto = await fixture("allowed", false);
    expect(await codes(auto.summary.runId, "local_hardhat")).toEqual([]);
    await humanDecision(auto.summary.runId, auto.policy.id, "rejected");
    for (const target of ["local_hardhat", "sepolia"] as const) {
      expect(await codes(auto.summary.runId, target)).toEqual(["APPROVAL_REJECTED"]);
    }
  });

  it("[AC-457-01] a Human approval after a System approval is attributed to the human", async () => {
    const auto = await fixture("allowed", false);
    await humanDecision(auto.summary.runId, auto.policy.id, "approved");
    expect(await ask(auto.summary.runId, "sepolia")).toMatchObject({
      ok: true,
      value: { allowed: true, approvalSource: "human", approverUserId: fx.user.pm.id },
    });
  });

  it("[AC-457-01] non-main, blocked and missing evidence return every reason, in order", async () => {
    const nonMain = await fixture("allowed", true, { branch: "feature/x", finalize: false });
    expect(await codes(nonMain.summary.runId, "sepolia")).toEqual([
      "NO_APPROVAL_ENTRY",
      "NOT_RELEASE_BRANCH",
    ]);
    const blocked = await fixture("blocked", true);
    expect(await codes(blocked.summary.runId, "local_hardhat")).toEqual([
      "NO_APPROVAL_ENTRY",
      "POLICY_BLOCKED",
    ]);
    const bare = await db.withTransaction((tx) =>
      seedApprovalFixtureRun(tx, ++runNumber, { branch: "main", outcome: "passed" }),
    );
    expect(await codes(bare.runId, "sepolia")).toEqual([
      "NO_APPROVAL_ENTRY",
      "POLICY_EVALUATION_MISSING",
    ]);
    const unfinalized = await fixture("allowed", true, { finalize: false });
    expect(await codes(unfinalized.summary.runId, "local_hardhat")).toEqual(["NO_APPROVAL_ENTRY"]);
  });

  it("[AC-457-01] a pending run closed by reevaluation stays denied", async () => {
    const { summary, evaluation, policy } = await fixture("allowed", true);
    await db.withTransaction(async (tx) => {
      const [closed] = await tx
        .insert(policyEvaluations)
        .values({
          projectId,
          runId: summary.runId,
          policyVersionId: policy.id,
          decision: "blocked",
          trigger: "reevaluation",
          supersedesEvaluationId: evaluation.id,
          reasons: [],
        })
        .returning();
      if (!closed) throw new Error("Missing closure fixture");
      await tx
        .update(runGovernance)
        .set({
          currentPolicyEvaluationId: closed.id,
          closedByEvaluationId: closed.id,
          closedByReevaluationAt: new Date(),
          rowVersion: 2,
        })
        .where(eq(runGovernance.runId, summary.runId));
    });
    expect(await codes(summary.runId, "local_hardhat")).toEqual(["POLICY_BLOCKED"]);
    expect(await codes(summary.runId, "sepolia")).toEqual(["POLICY_BLOCKED"]);
  });

  it("[AC-457-01] historical approval stays valid after the project policy changes", async () => {
    const human = await fixture("allowed", true);
    await humanDecision(human.summary.runId, human.policy.id, "approved");
    await fixture("blocked", false); // a newer policy version for the same project
    expect(await codes(human.summary.runId, "sepolia")).toEqual([]);
  });

  it("[AC-457-02] contradictory evidence fails closed and never allows", async () => {
    const bad = await fixture("allowed", true);
    // Governance says Approved/Human but there is no Human decision row.
    await db.withTransaction((tx) =>
      tx
        .update(runGovernance)
        .set({
          approvalSource: "human",
          approvalStatus: "approved",
          decidedAt: new Date(),
          rowVersion: 2,
        })
        .where(eq(runGovernance.runId, bad.summary.runId)),
    );
    await expect(ask(bad.summary.runId, "local_hardhat")).rejects.toBeInstanceOf(ConsistencyError);
    // An entry on a non-main run is contradictory, not a plain denial.
    const nonMain = await fixture("allowed", true, { branch: "feature/y", finalize: false });
    await db.withTransaction((tx) =>
      tx.insert(runGovernance).values({
        runId: nonMain.summary.runId,
        projectId,
        approvalStatus: "pending_approval",
        currentPolicyEvaluationId: nonMain.evaluation.id,
      }),
    );
    await expect(ask(nonMain.summary.runId, "sepolia")).rejects.toBeInstanceOf(ConsistencyError);
  });

  it("[AC-457-02] scope: out-of-project, wrong-organization, no-project and archived contexts", async () => {
    const human = await fixture("allowed", true);
    await humanDecision(human.summary.runId, human.policy.id, "approved");
    const id = human.summary.runId;
    expect(await ask(otherRunId, "sepolia")).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
    const wrongOrg = {
      ...ctx,
      organizationId: "019ae000-0000-7000-8000-0000000fffff" as CallContext["organizationId"],
    };
    expect(await ask(id, "sepolia", wrongOrg)).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
    const noProject = { ...ctx, projectId: undefined };
    expect(await ask(id, "sepolia", noProject as unknown as CallContext)).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
    // A system caller (authorized submission) gets the same answer as a user.
    expect(await ask(id, "sepolia", systemCtx)).toMatchObject({
      ok: true,
      value: { allowed: true },
    });
    // Archived projects are M2's check; the gate still reports governance.
    await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
    try {
      expect(await ask(id, "sepolia")).toMatchObject({ ok: true, value: { allowed: true } });
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, null));
    }
  });

  it("[AC-457-02] reads fresh rows on every call and writes nothing", async () => {
    const run = await fixture("allowed", true);
    const counts = async () =>
      (
        await db.db.execute<{
          audits: number;
          jobs: number;
          approvals: number;
          entries: number;
        }>(sql`
          SELECT (SELECT count(*)::int FROM platform.audit_events) AS audits,
                 (SELECT count(*)::int FROM pgboss.job) AS jobs,
                 (SELECT count(*)::int FROM governance.run_approvals) AS approvals,
                 (SELECT count(*)::int FROM governance.run_governance) AS entries`)
      ).rows[0];
    expect(await codes(run.summary.runId, "sepolia")).toEqual(["APPROVAL_PENDING"]);
    const before = await counts();
    await ask(run.summary.runId, "sepolia");
    await ask(run.summary.runId, "local_hardhat");
    expect(await counts()).toEqual(before);
    await humanDecision(run.summary.runId, run.policy.id, "approved");
    expect(await codes(run.summary.runId, "sepolia")).toEqual([]);
  });

  it("[AC-457-02] infrastructure failure is UnavailableError, never an answer", async () => {
    const run = await fixture("allowed", true);
    const spy = vi
      .spyOn(governance, "getRunGovernance")
      .mockRejectedValueOnce(new Error("db down"));
    try {
      await expect(ask(run.summary.runId, "sepolia")).rejects.toBeInstanceOf(UnavailableError);
    } finally {
      spy.mockRestore();
    }
  });
});
