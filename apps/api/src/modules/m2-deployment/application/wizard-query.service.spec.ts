import { describe, expect, it, vi } from "vitest";
import type { ProjectId, RunId } from "@chainops/contracts";
import { ForbiddenError } from "../../../platform/errors/platform.error.js";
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

function makeService(opts?: {
  allow?: ReadonlyArray<"deployment.request">;
  denyReason?: "ROLE_INSUFFICIENT" | "PROJECT_ARCHIVED";
  failBalanceFor?: string;
  gateError?: boolean;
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

  if (opts?.gateError) {
    vi.spyOn(gate, "checkRunForTarget").mockResolvedValue(
      fail("notFound", "PLATFORM_NOT_FOUND", "Gate error"),
    );
  }

  const runs = new RunReadServiceStandIn([
    { summary: run128Summary },
    { summary: { ...run128Summary, runId: AUTO_RUN, runNumber: 129 } },
    { summary: { ...run128Summary, runId: REJECTED_RUN, runNumber: 130 } },
    { summary: { ...run128Summary, runId: NON_MAIN_RUN, runNumber: 131, branch: "feat/x" } },
    { summary: { ...run128Summary, runId: OTHER_RUN, projectId: OTHER_PROJECT, runNumber: 99 } },
  ]);

  const artifacts = new ArtifactReadServiceStandIn({
    artifacts: [
      { ref: escrowArtifactRef, abi: [], creationBytecode: "0x6080" },
      { ref: mockArtifactRef, abi: [], creationBytecode: "0x6080" },
    ],
  });

  const environments = new EnvironmentReadServiceStandIn({
    environments: [localEnvironment, sepoliaEnvironment],
  });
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
  it("[AC-209] Approved/System allows Local only; Rejected blocks every target; non-main -> NOT_RELEASE_BRANCH", async () => {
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

  it("[AC-209] fails closed when gate returns an error", async () => {
    const { service, ctx } = makeService({ gateError: true });
    const res = await service.getEligibility(ctx, fx.project.chainVault.id, [m1Ids.run128]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.value.runs[0]?.targets.local_hardhat.allowed).toBe(false);
    expect(res.value.runs[0]?.targets.sepolia.allowed).toBe(false);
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
});
