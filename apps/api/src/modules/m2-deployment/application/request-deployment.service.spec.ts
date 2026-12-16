import { describe, expect, it, vi } from "vitest";
import {
  GATE_DENIAL_REASON_VALUES,
  type ArtifactId,
  type DeploymentAttemptId,
  type GateDenialReason,
  type m1,
} from "@chainops/contracts";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  ArtifactReadServiceStandIn,
  EnvironmentReadServiceStandIn,
  InMemoryChain,
  RpcClientFactoryStandIn,
  RunReadServiceStandIn,
  escrowArtifactRef,
  escrowBytecode,
  hardhatAccount0Address,
  localEnvironment,
  m1Ids,
  mockArtifactRef,
  run128Summary,
} from "../../../../test/support/stand-ins/m1/index.js";
import { DeploymentGateStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import {
  AuditStandIn,
  PermissionStandIn,
  ProjectLifecycleStandIn,
  userCtx,
} from "../../../../test/support/stand-ins/m5/index.js";
import type { DeploymentRow, DeploymentsRepository } from "../infra/deployments.repository.js";
import { RequestDeploymentService } from "./request-deployment.service.js";

function makeSetup(overrides?: {
  allow?: "all" | ReadonlyArray<"deployment.request">;
  gateDenial?: GateDenialReason;
  runOutcome?: "passed" | "test_failed";
  artifactId?: ArtifactId;
  corruptArtifact?: boolean;
  envReachable?: boolean;
  noWallet?: boolean;
  walletBusy?: boolean;
  balanceWei?: bigint;
  rpcFail?: boolean;
  gasEstimate?: bigint;
  estimateFails?: boolean;
  balanceFails?: boolean;
  projectLifecycle?: "active" | "archived";
}) {
  const ctx = userCtx(fx.user.developer.id, fx.project.chainVault.id);

  const permissions = new PermissionStandIn({
    allow: overrides?.allow ?? ["deployment.request"],
  });
  const projectLifecycle = new ProjectLifecycleStandIn([
    [fx.project.chainVault.id, overrides?.projectLifecycle ?? "active"],
  ]);
  const audit = new AuditStandIn();
  const gate = new DeploymentGateStandIn();
  if (overrides?.gateDenial) {
    gate.deny(m1Ids.run128, "local_hardhat", [overrides.gateDenial]);
  } else {
    gate.allow(m1Ids.run128, "local_hardhat");
  }

  const runs = new RunReadServiceStandIn([
    {
      summary: {
        ...run128Summary,
        outcome: overrides?.runOutcome ?? "passed",
      },
    },
  ]);

  const artifacts = new ArtifactReadServiceStandIn({
    artifacts: [
      {
        ref: escrowArtifactRef,
        abi: [{ type: "constructor", inputs: [{ name: "arbiter", type: "address" }] }],
        creationBytecode: escrowBytecode,
      },
      { ref: mockArtifactRef, abi: [], creationBytecode: "0x6080" },
    ],
    integrityFailures: overrides?.corruptArtifact ? [m1Ids.escrowArtifact] : [],
  });

  const env: m1.EnvironmentDescriptor = {
    ...localEnvironment,
    connectionStatus: overrides?.envReachable === false ? "unreachable" : "reachable",
    walletAddress: overrides?.noWallet ? null : localEnvironment.walletAddress,
    walletId: overrides?.noWallet ? null : localEnvironment.walletId,
    walletGeneration: overrides?.noWallet ? 0 : 1,
  };
  const environments = new EnvironmentReadServiceStandIn({ environments: [env] });

  const chain = new InMemoryChain(localEnvironment.chainId);
  chain.balances.set(hardhatAccount0Address, overrides?.balanceWei ?? 10_000_000_000_000_000_000n);
  const rpcFactory = new RpcClientFactoryStandIn({
    chains: new Map([[localEnvironment.id, chain]]),
  });
  if (overrides?.gasEstimate !== undefined) chain.gasEstimate = overrides.gasEstimate;
  if (overrides?.estimateFails) {
    const real = chain.deployClient(localEnvironment.id);
    vi.spyOn(rpcFactory, "clientFor").mockResolvedValue({
      ok: true,
      value: {
        ...real,
        estimateGas: () => Promise.reject(new UnavailableError("rpc", { code: "M1_RPC_ERROR" })),
      },
    });
  }
  if (overrides?.balanceFails) {
    const real = chain.deployClient(localEnvironment.id);
    vi.spyOn(rpcFactory, "clientFor").mockResolvedValue({
      ok: true,
      value: {
        ...real,
        getBalance: () => Promise.reject(new UnavailableError("rpc", { code: "M1_RPC_ERROR" })),
      },
    });
  }
  if (overrides?.rpcFail) {
    vi.spyOn(rpcFactory, "clientFor").mockResolvedValue({
      ok: true,
      value: {
        purpose: "deploy",
        environmentId: localEnvironment.id,
        getChainId: () => Promise.reject(new Error("rpc down")),
        getBlockNumber: () => Promise.reject(new Error("rpc down")),
        getBalance: () => Promise.reject(new Error("rpc down")),
        getPendingTransactionCount: () => Promise.reject(new Error("rpc down")),
        estimateGas: () => Promise.reject(new Error("rpc down")),
        getFeeData: () => Promise.reject(new Error("rpc down")),
        sendRawTransaction: () => Promise.reject(new Error("rpc down")),
        getTransactionReceipt: () => Promise.reject(new Error("rpc down")),
        getTransactionByHash: () => Promise.reject(new Error("rpc down")),
        getCode: () => Promise.reject(new Error("rpc down")),
        getBlockHash: () => Promise.reject(new Error("rpc down")),
      },
    });
  }

  const sentJobs: Array<{ queue: string; payload: unknown; options: unknown }> = [];
  const queue: m1.QueueService = {
    register: () => {},
    onDeadLetter: () => {},
    deleteJob: () => Promise.resolve(),
    providePeriodicPayloads: () => {},
    every: () => {},
    sendInTx: (_tx, queueName, payload, options) => {
      sentJobs.push({ queue: queueName, payload, options });
      return Promise.resolve("00000000-0000-7000-8000-000000000999" as never);
    },
  };

  const insertedRows: DeploymentRow[] = [];
  const repo = {
    hasUnresolvedForWalletInTx: vi.fn().mockResolvedValue(overrides?.walletBusy ?? false),
    insertAttemptInTx: vi.fn().mockImplementation((_tx, input) => {
      const row = {
        ...input,
        id: "00000000-0000-7000-8000-000000000501" as DeploymentAttemptId,
        failureReason: null,
        failureDetailCode: null,
        errorMessage: null,
        nonce: null,
        rawSignedTx: null,
        txHash: null,
        signedAt: null,
        submittedAt: null,
        confirmedAt: null,
        failedAt: null,
        unknownAt: null,
        registrySyncStatus: null,
        registrySyncError: null,
        createdAt: new Date("2026-12-05T10:00:00.000Z"),
        updatedAt: new Date("2026-12-05T10:00:00.000Z"),
      } as DeploymentRow;
      insertedRows.push(row);
      return Promise.resolve(row);
    }),
  } as unknown as DeploymentsRepository;

  const db = {
    withTransaction: <T>(fn: (tx: Tx) => Promise<T>) => fn({} as Tx),
  } as unknown as DatabaseService;

  const service = new RequestDeploymentService(
    db,
    repo,
    permissions,
    projectLifecycle,
    audit,
    gate,
    runs,
    artifacts,
    environments,
    rpcFactory,
    queue,
  );

  const validInput = {
    projectId: fx.project.chainVault.id,
    runId: m1Ids.run128,
    artifactId: overrides?.artifactId ?? m1Ids.escrowArtifact,
    environmentId: localEnvironment.id,
    constructorArgs: [hardhatAccount0Address],
    valueWei: 0n,
  };

  return { service, ctx, validInput, audit, sentJobs, insertedRows };
}

describe("RequestDeploymentService", () => {
  it("[AC-T-M2-004] preflight and requestDeployment create attempt, audit event, and queued job in one tx", async () => {
    const { service, ctx, validInput, audit, sentJobs, insertedRows } = makeSetup();

    const pre = await service.preflight(ctx, validInput);
    expect(pre.ok).toBe(true);
    if (pre.ok) {
      expect(pre.value.gasLimit).toBeGreaterThan(0n);
      expect(pre.value.balanceAfterWei).toBeLessThan(pre.value.balanceWei);
    }

    const res = await service.requestDeployment(ctx, validInput);
    expect(res.ok).toBe(true);
    expect(insertedRows).toHaveLength(1);
    expect(insertedRows[0]?.status).toBe("pending");
    expect(insertedRows[0]?.stage).toBe("queued");

    expect(audit.events).toHaveLength(1);
    expect(audit.events[0]?.action).toBe("m2.deployment.requested");

    expect(sentJobs).toHaveLength(1);
    expect(sentJobs[0]?.queue).toBe("m2.submit-deployment");
    // The worker acts as itself and re-checks the requester (ADR-020 rule 6.2).
    expect(sentJobs[0]?.payload).toMatchObject({
      actor: { kind: "system", component: "m2.deployment-submitter" },
    });
    expect(sentJobs[0]?.options).toEqual({
      singletonKey: `${localEnvironment.chainId}:${hardhatAccount0Address.toLowerCase()}`,
    });
  });

  it.each(GATE_DENIAL_REASON_VALUES)(
    "[AC-T-M2-004] surfaces gate denial reason %s in preflight failure",
    async (reason) => {
      const { service, ctx, validInput } = makeSetup({ gateDenial: reason });
      const res = await service.requestDeployment(ctx, validInput);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.error.code).toBe("M2_PREFLIGHT_FAILED");
        expect(res.error.reasons?.map((r) => r.code)).toContain(reason);
      }
    },
  );

  it("[AC-T-M2-004] refuses non-deployable and corrupt artifacts with distinct preflight reasons", async () => {
    const nonDeployable = makeSetup({ artifactId: m1Ids.mockArtifact });
    const res1 = await nonDeployable.service.preflight(nonDeployable.ctx, nonDeployable.validInput);
    expect(res1.ok).toBe(false);
    if (!res1.ok) {
      expect(res1.error.reasons?.map((r) => r.code)).toContain("ARTIFACT_NOT_DEPLOYABLE");
    }

    const corrupt = makeSetup({ corruptArtifact: true });
    const res2 = await corrupt.service.preflight(corrupt.ctx, corrupt.validInput);
    expect(res2.ok).toBe(false);
    if (!res2.ok) {
      expect(res2.error.reasons?.map((r) => r.code)).toContain("ARTIFACT_INTEGRITY_FAILED");
    }
  });

  it("[AC-T-M2-004] refuses invalid constructor args and non-payable value", async () => {
    const { service, ctx, validInput } = makeSetup();

    const badArgs = await service.preflight(ctx, { ...validInput, constructorArgs: ["bad"] });
    expect(badArgs.ok).toBe(false);
    if (!badArgs.ok) {
      expect(badArgs.error.reasons?.map((r) => r.code)).toContain("CONSTRUCTOR_ARGS_INVALID");
    }

    const badValue = await service.preflight(ctx, { ...validInput, valueWei: 1n });
    expect(badValue.ok).toBe(false);
    if (!badValue.ok) {
      expect(badValue.error.reasons?.map((r) => r.code)).toContain("VALUE_NOT_ALLOWED");
    }
  });

  it("[AC-T-M2-004] refuses unreachable env, unready wallet, busy wallet, low balance, and RPC failure", async () => {
    const envDown = makeSetup({ envReachable: false });
    const r1 = await envDown.service.preflight(envDown.ctx, envDown.validInput);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.error.reasons?.map((r) => r.code)).toContain("RPC_UNAVAILABLE");

    const noWallet = makeSetup({ noWallet: true });
    const r2 = await noWallet.service.preflight(noWallet.ctx, noWallet.validInput);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.error.reasons?.map((r) => r.code)).toContain("WALLET_NOT_READY");

    const busy = makeSetup({ walletBusy: true });
    const r3 = await busy.service.preflight(busy.ctx, busy.validInput);
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.error.reasons?.map((r) => r.code)).toContain("WALLET_BUSY");

    const broke = makeSetup({ balanceWei: 1n });
    const r4 = await broke.service.preflight(broke.ctx, broke.validInput);
    expect(r4.ok).toBe(false);
    if (!r4.ok) expect(r4.error.reasons?.map((r) => r.code)).toContain("INSUFFICIENT_BALANCE");

    const rpcErr = makeSetup({ rpcFail: true });
    const r5 = await rpcErr.service.preflight(rpcErr.ctx, rpcErr.validInput);
    expect(r5.ok).toBe(false);
    if (!r5.ok) expect(r5.error.reasons?.map((r) => r.code)).toContain("RPC_UNAVAILABLE");
  });

  it("[AC-#212-03] refuses an estimate whose 1.2x buffer is above the gas cap, with the code", async () => {
    const over = makeSetup({ gasEstimate: 25_000_001n });
    const res = await over.service.preflight(over.ctx, over.validInput);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("M2_PREFLIGHT_FAILED");
      expect(res.error.reasons?.map((r) => r.code)).toContain("GAS_LIMIT_EXCEEDED");
    }

    const atCap = makeSetup({ gasEstimate: 25_000_000n });
    expect((await atCap.service.preflight(atCap.ctx, atCap.validInput)).ok).toBe(true);
  });

  it("[AC-#212-03] a failed estimate is ESTIMATE_FAILED, not an RPC outage", async () => {
    const failing = makeSetup({ estimateFails: true });
    const res = await failing.service.preflight(failing.ctx, failing.validInput);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.reasons?.map((r) => r.code)).toEqual(["ESTIMATE_FAILED"]);
    }
  });

  it("[AC-#212-03] a node error on a balance read is an RPC outage, not a failed estimate", async () => {
    const failing = makeSetup({ balanceFails: true });
    const res = await failing.service.preflight(failing.ctx, failing.validInput);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.reasons?.map((r) => r.code)).toEqual(["RPC_UNAVAILABLE"]);
    }
  });

  it("[AC-#212-02] the preflight answer carries gas, max cost and the balance after", async () => {
    const { service, ctx, validInput } = makeSetup({ gasEstimate: 1_000_000n });
    const res = await service.preflight(ctx, validInput);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.gasLimit).toBe(1_200_000n);
      expect(res.value.maxCostWei).toBe(res.value.gasLimit * res.value.maxFeePerGasWei);
      expect(res.value.balanceAfterWei).toBe(res.value.balanceWei - res.value.maxCostWei);
    }
  });

  it("[AC-T-M2-004] refuses caller lacking deployment.request permission", async () => {
    const { service, ctx, validInput } = makeSetup({ allow: [] });
    await expect(service.requestDeployment(ctx, validInput)).rejects.toThrow(ForbiddenError);
  });

  it("[AC-T-M2-004] refuses archived project with M5_PROJECT_ARCHIVED and writes nothing", async () => {
    const { service, ctx, validInput, insertedRows, audit, sentJobs } = makeSetup({
      projectLifecycle: "archived",
    });
    const res = await service.requestDeployment(ctx, validInput);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("M5_PROJECT_ARCHIVED");
    }
    expect(insertedRows).toHaveLength(0);
    expect(audit.events).toHaveLength(0);
    expect(sentJobs).toHaveLength(0);
  });
});
