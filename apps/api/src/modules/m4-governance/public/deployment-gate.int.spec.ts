// C-013 contract suite: deployment-gate query (ADR-022 rule 8, TST-11).
// Runs against the stand-in now; the real side is added by the M4 gate ticket.
import { GATE_DENIAL_REASON_VALUES, type m4 } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { DeploymentGateStandIn, m4Runs } from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type DeploymentGate = m4.DeploymentGate;

const ctx = userCtx(fx.user.developer.id);

const gateContract = defineContractSuite<DeploymentGate>("DeploymentGate", (gate) => {
  it("[C-013] allows an approved run on its target", async () => {
    const result = await gate().checkRunForTarget(ctx, {
      runId: m4Runs.r128,
      targetNetwork: "sepolia",
    });
    expect(result).toMatchObject({
      ok: true,
      value: { allowed: true, approvalStatus: "approved", denialReasons: [] },
    });
  });

  it("[C-013] returns every applicable denial reason together", async () => {
    const result = await gate().checkRunForTarget(ctx, {
      runId: m4Runs.r129,
      targetNetwork: "sepolia",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.allowed).toBe(false);
    expect(result.value.denialReasons.map((reason) => reason.code)).toEqual([
      "APPROVAL_PENDING",
      "NOT_RELEASE_BRANCH",
    ]);
  });

  it("[C-013] a run not in scope is not found", async () => {
    const result = await gate().checkRunForTarget(ctx, {
      runId: m4Runs.unknown,
      targetNetwork: "local_hardhat",
    });
    expect(result).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
  });
});

gateContract("stand-in", () =>
  new DeploymentGateStandIn()
    .allow(m4Runs.r128, "sepolia")
    .deny(m4Runs.r129, "sepolia", ["APPROVAL_PENDING", "NOT_RELEASE_BRANCH"]),
);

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
