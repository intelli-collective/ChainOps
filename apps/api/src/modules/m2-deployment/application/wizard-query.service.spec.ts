import { describe, expect, it, vi } from "vitest";
import type { ProjectId, RunId } from "@chainops/contracts";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail } from "../../../platform/errors/result.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  ArtifactReadServiceStandIn,
  EnvironmentReadServiceStandIn,
  RunReadServiceStandIn,
  escrowArtifactRef,
  localEnvironment,
  m1Ids,
  mockArtifactRef,
  run128Summary,
  sepoliaEnvironment,
} from "../../../../test/support/stand-ins/m1/index.js";
import { DeploymentGateStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import { PermissionStandIn, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { WizardQueryService } from "./wizard-query.service.js";

const OTHER_PROJECT = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const OTHER_RUN = "019ae000-0000-7000-8000-000000000999" as RunId;
const AUTO_RUN = "019ae000-0000-7000-8000-000000000991" as RunId;
const REJECTED_RUN = "019ae000-0000-7000-8000-000000000992" as RunId;
const NON_MAIN_RUN = "019ae000-0000-7000-8000-000000000993" as RunId;
const FAILED_RUN = "019ae000-0000-7000-8000-000000000994" as RunId;
const RUNNING_RUN = "019ae000-0000-7000-8000-000000000995" as RunId;

function makeService(opts?: {
  allow?: ReadonlyArray<"deployment.request">;
  denyReason?: "ROLE_INSUFFICIENT" | "PROJECT_ARCHIVED";
  failBalanceFor?: string;
  gateError?: boolean;
  gateReject?: boolean;
  artifactReject?: boolean;
  environmentReject?: boolean;
}) {
  const ctx = userCtx(fx.user.developer.id, fx.project.chainVault.id);
  const permissions = new PermissionStandIn({
    allow: opts?.allow ?? (opts?.denyReason ? [] : ["deployment.request"]),
    ...(opts?.denyReason ? { deny: { "deployment.request": opts.denyReason } } : {}),
  });

  const gate = new DeploymentGateStandIn();
  gate.allow(m1Ids.run128, "local_hardhat");
  gate.allow(m1Ids.run128, "sepolia");
  gate.allow(AUTO_RUN, "local_hardhat", { approvalSource: "system" });
  gate.deny(AUTO_RUN, "sepolia", ["AUTO_APPROVAL_LOCAL_ONLY"]);
  gate.deny(REJECTED_RUN, "local_hardhat", ["APPROVAL_REJECTED"]);
  gate.deny(REJECTED_RUN, "sepolia", ["APPROVAL_REJECTED"]);
  gate.deny(NON_MAIN_RUN, "local_hardhat", ["NOT_RELEASE_BRANCH"]);
  gate.deny(NON_MAIN_RUN, "sepolia", ["NOT_RELEASE_BRANCH"]);
  // Even if the gate allows a non-passed/non-finished run, M2 must mark allowed: false (R209-08).
  gate.allow(FAILED_RUN, "local_hardhat");
  gate.allow(FAILED_RUN, "sepolia");
  gate.allow(RUNNING_RUN, "local_hardhat");
  gate.allow(RUNNING_RUN, "sepolia");

  if (opts?.gateError) {
    vi.spyOn(gate, "checkRunForTarget").mockResolvedValue(
      fail("notFound", "PLATFORM_NOT_FOUND", "Gate error"),
    );
  }
  if (opts?.gateReject) {
    vi.spyOn(gate, "checkRunForTarget").mockRejectedValue(new Error("Gate unavailable"));
  }

  const runs = new RunReadServiceStandIn([
    { summary: run128Summary },
    { summary: { ...run128Summary, runId: AUTO_RUN, runNumber: 129 } },
    { summary: { ...run128Summary, runId: REJECTED_RUN, runNumber: 130 } },
    { summary: { ...run128Summary, runId: NON_MAIN_RUN, runNumber: 131, branch: "feat/x" } },
    { summary: { ...run128Summary, runId: FAILED_RUN, runNumber: 132, outcome: "test_failed" } },
    {
      summary: {
        ...run128Summary,
        runId: RUNNING_RUN,
        runNumber: 133,
        status: "running",
        outcome: null,
      },
    },
    { summary: { ...run128Summary, runId: OTHER_RUN, projectId: OTHER_PROJECT, runNumber: 99 } },
  ]);

  const artifacts = new ArtifactReadServiceStandIn({
    artifacts: [
      {
        ref: escrowArtifactRef,
        abi: [
          {
            type: "constructor",
            stateMutability: "nonpayable",
            inputs: [{ name: "arbiter", type: "address" }],
          },
        ],
        creationBytecode: "0x6080",
      },
      { ref: mockArtifactRef, abi: [], creationBytecode: "0x6080" },
    ],
  });
  if (opts?.artifactReject) {
    vi.spyOn(artifacts, "listForRun").mockRejectedValue(new Error("Artifact service down"));
  }

  const environments = new EnvironmentReadServiceStandIn({
    environments: [localEnvironment, sepoliaEnvironment],
  });
  if (opts?.environmentReject) {
    vi.spyOn(environments, "listForProject").mockRejectedValue(new Error("Env service down"));
  }
  if (opts?.failBalanceFor) {
    const orig = environments.getBalance.bind(environments);
    vi.spyOn(environments, "getBalance").mockImplementation((c, envId) =>
      envId === opts.failBalanceFor
        ? Promise.resolve(fail("notFound", "M1_RPC_ERROR", "RPC down"))
        : orig(c, envId),
    );
  }

  const service = new WizardQueryService(permissions, gate, runs, artifacts, environments);
  return { service, ctx };
}

describe("WizardQueryService (#209)", () => {
  it("[AC-M4.5.F03-02] Approved/System allows Local only; Rejected blocks every target; non-main -> NOT_RELEASE_BRANCH", async () => {
    const { service, ctx } = makeService();
    const res = await service.getEligibility(ctx, fx.project.chainVault.id, [
      m1Ids.run128,
      AUTO_RUN,
      REJECTED_RUN,
      NON_MAIN_RUN,
      OTHER_RUN,
    ]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    // Cross-project run OTHER_RUN is silently omitted.
    expect(res.value.runs.map((r) => r.runId)).toEqual([
      m1Ids.run128,
      AUTO_RUN,
      REJECTED_RUN,
      NON_MAIN_RUN,
    ]);

    const [human, auto, rejected, nonMain] = res.value.runs;
    expect(human?.targets.local_hardhat.allowed).toBe(true);
    expect(human?.targets.sepolia.allowed).toBe(true);

    expect(auto?.approvalSource).toBe("system");
    expect(auto?.targets.local_hardhat.allowed).toBe(true);
    expect(auto?.targets.sepolia.allowed).toBe(false);
    expect(auto?.targets.sepolia.denialReasons.map((d) => d.code)).toContain(
      "AUTO_APPROVAL_LOCAL_ONLY",
    );

    expect(rejected?.targets.local_hardhat.allowed).toBe(false);
    expect(rejected?.targets.sepolia.allowed).toBe(false);
    expect(rejected?.targets.local_hardhat.denialReasons.map((d) => d.code)).toContain(
      "APPROVAL_REJECTED",
    );

    expect(nonMain?.targets.local_hardhat.denialReasons.map((d) => d.code)).toContain(
      "NOT_RELEASE_BRANCH",
    );
  });

  it("[AC-209] returns gate failure Result instead of masking it as POLICY_BLOCKED (R209-03)", async () => {
    const { service, ctx } = makeService({ gateError: true });
    const res = await service.getEligibility(ctx, fx.project.chainVault.id, [m1Ids.run128]);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("PLATFORM_NOT_FOUND");
    }
  });

  it("[AC-209] throws UnavailableError when gate rejects (R209-03)", async () => {
    const { service, ctx } = makeService({ gateReject: true });
    await expect(
      service.getEligibility(ctx, fx.project.chainVault.id, [m1Ids.run128]),
    ).rejects.toThrow(UnavailableError);
  });

  it("[AC-209] marks non-finished or non-passed runs allowed: false even if gate allows (R209-08)", async () => {
    const { service, ctx } = makeService();
    const res = await service.getEligibility(ctx, fx.project.chainVault.id, [
      FAILED_RUN,
      RUNNING_RUN,
    ]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    for (const item of res.value.runs) {
      expect(item.targets.local_hardhat.allowed).toBe(false);
      expect(item.targets.sepolia.allowed).toBe(false);
      expect(item.targets.local_hardhat.denialReasons).toEqual([]);
      expect(item.targets.sepolia.denialReasons).toEqual([]);
    }
  });

  it("[AC-209] throws UnavailableError when artifact or environment service rejects (R209-07)", async () => {
    const artDown = makeService({ artifactReject: true });
    await expect(
      artDown.service.getOptions(artDown.ctx, fx.project.chainVault.id, m1Ids.run128),
    ).rejects.toThrow(UnavailableError);

    const envDown = makeService({ environmentReject: true });
    await expect(
      envDown.service.getOptions(envDown.ctx, fx.project.chainVault.id, m1Ids.run128),
    ).rejects.toThrow(UnavailableError);
  });

  it("[AC-209] getOptions returns run artifacts and environments with decimal string balances (null on RPC error)", async () => {
    const { service, ctx } = makeService({ failBalanceFor: sepoliaEnvironment.id });
    const res = await service.getOptions(ctx, fx.project.chainVault.id, m1Ids.run128);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.artifacts.map((a) => a.contractName)).toEqual(["Escrow", "MockToken"]);
    const local = res.value.environments.find((e) => e.id === localEnvironment.id);
    const sepolia = res.value.environments.find((e) => e.id === sepoliaEnvironment.id);
    expect(local?.balanceWei).toBe("10000000000000000000");
    expect(sepolia?.balanceWei).toBeNull();
  });

  it("[AC-209] refuses caller lacking deployment.request and archived project on both methods", async () => {
    const denied = makeService({ denyReason: "ROLE_INSUFFICIENT" });
    await expect(
      denied.service.getEligibility(denied.ctx, fx.project.chainVault.id, [m1Ids.run128]),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      denied.service.getOptions(denied.ctx, fx.project.chainVault.id, m1Ids.run128),
    ).rejects.toThrow(ForbiddenError);

    const archived = makeService({ denyReason: "PROJECT_ARCHIVED" });
    await expect(
      archived.service.getEligibility(archived.ctx, fx.project.chainVault.id, [m1Ids.run128]),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      archived.service.getOptions(archived.ctx, fx.project.chainVault.id, m1Ids.run128),
    ).rejects.toThrow(ForbiddenError);
  });

  it("[AC-#212-01] returns the constructor inputs and payable flag of one artifact", async () => {
    const { service, ctx } = makeService();
    const res = await service.getConstructorInputs(
      ctx,
      fx.project.chainVault.id,
      m1Ids.escrowArtifact,
    );
    expect(res).toEqual({
      ok: true,
      value: {
        artifactId: m1Ids.escrowArtifact,
        contractName: escrowArtifactRef.contractName,
        payable: false,
        inputs: [{ name: "arbiter", type: "address" }],
      },
    });
  });

  it("[AC-#212-01] a contract with no constructor has no inputs; permission is required", async () => {
    const { service, ctx } = makeService();
    const none = await service.getConstructorInputs(
      ctx,
      fx.project.chainVault.id,
      mockArtifactRef.artifactId,
    );
    expect(none.ok && none.value.inputs).toEqual([]);

    const denied = makeService({ denyReason: "ROLE_INSUFFICIENT" });
    await expect(
      denied.service.getConstructorInputs(
        denied.ctx,
        fx.project.chainVault.id,
        m1Ids.escrowArtifact,
      ),
    ).rejects.toThrow(ForbiddenError);
  });
});
