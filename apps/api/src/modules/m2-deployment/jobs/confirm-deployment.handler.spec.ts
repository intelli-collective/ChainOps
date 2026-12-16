import {
  type Address,
  type BlockHash,
  type CallContext,
  type CorrelationId,
  type DeploymentAttemptId,
  type EnvironmentId,
  type JobId,
  type m1,
  type m5,
  type OrganizationId,
  type ProjectId,
  type RunId,
  type TxHash,
  type UserId,
} from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type { DeploymentRow, DeploymentsRepository } from "../infra/deployments.repository.js";
import { ConfirmDeploymentHandler } from "./confirm-deployment.handler.js";

const projectId = "019ae000-0000-7000-8000-000000000001" as ProjectId;
const orgId = "019ae000-0000-7000-8000-000000000002" as OrganizationId;
const envId = "019ae000-0000-7000-8000-000000000003" as EnvironmentId;
const attemptId = "019ae000-0000-7000-8000-000000000004" as DeploymentAttemptId;
const runId = "019ae000-0000-7000-8000-000000000005" as RunId;
const userId = "019ae000-0000-7000-8000-000000000006" as UserId;
const txHash = ("0x" + "aa".repeat(32)) as TxHash;
const blockHash = ("0x" + "bb".repeat(32)) as BlockHash;
const contractAddress = ("0x" + "cc".repeat(20)) as Address;

function makeRow(overrides: Partial<DeploymentRow> = {}): DeploymentRow {
  return {
    id: attemptId,
    projectId,
    runId,
    artifactId: "019ae000-0000-7000-8000-000000000007" as DeploymentRow["artifactId"],
    artifactSha256: "a".repeat(64),
    environmentId: envId,
    network: "local_hardhat",
    chainId: 31337n,
    walletId: "019ae000-0000-7000-8000-000000000008",
    walletAddress: ("0x" + "11".repeat(20)) as Address,
    walletGeneration: 1,
    contractName: "Escrow",
    constructorArgs: [],
    valueWei: 0n,
    gasLimit: 600_000n,
    maxFeePerGasWei: 3_000_000_000n,
    maxPriorityFeePerGasWei: 1_000_000_000n,
    maxCostWei: 1_800_000_000_000_000n,
    requestedByUserId: userId,
    status: "pending",
    stage: "submitted",
    failureReason: null,
    failureDetailCode: null,
    errorMessage: null,
    nonce: 1n,
    rawSignedTx: "0xdeadbeef",
    txHash,
    signedAt: new Date("2026-12-16T10:00:00.000Z"),
    submittedAt: new Date(),
    confirmedAt: null,
    failedAt: null,
    unknownAt: null,
    registrySyncStatus: null,
    registrySyncError: null,
    correlationId: "corr-228",
    createdAt: new Date("2026-12-16T10:00:00.000Z"),
    updatedAt: new Date("2026-12-16T10:00:00.000Z"),
    ...overrides,
  };
}

function makeReceipt(status: "success" | "reverted" = "success"): m1.RpcReceipt {
  return {
    txHash,
    status,
    blockNumber: 100n,
    blockHash,
    contractAddress: status === "success" ? contractAddress : null,
    gasUsed: 150_000n,
    effectiveGasPriceWei: 2_000_000_000n,
    from: ("0x" + "11".repeat(20)) as Address,
    to: null,
  };
}

function makeJob(): m1.JobContext<"m2.confirm-deployment"> {
  return {
    id: "job-1" as JobId,
    queue: "m2.confirm-deployment",
    retryCount: 0,
    data: {
      v: 1,
      correlationId: "corr-228" as CorrelationId,
      actor: { kind: "system", component: "m2.deployment-confirmer" },
      orgId,
      projectId,
      deploymentAttemptId: attemptId,
    },
  };
}

function makeHarness(
  options: {
    row?: DeploymentRow;
    confirmationsRequired?: number;
    headBlock?: bigint;
    receipt?: m1.RpcReceipt | null;
    casReturns?: boolean;
    envError?: boolean;
    rpcError?: boolean;
    throwOnRpc?: boolean;
  } = {},
) {
  const row = options.row ?? makeRow();
  const ctx: CallContext = {
    actor: { kind: "system", component: "m2.deployment-confirmer" },
    organizationId: orgId,
    projectId,
    correlationId: "corr-228" as CorrelationId,
  };

  const db = {
    withTransaction: <T>(op: (tx: Tx) => Promise<T>) => op({} as Tx),
  } as unknown as DatabaseService;

  const cas = options.casReturns ?? true;
  const recordConfirmingInTx = vi.fn().mockResolvedValue(cas);
  const markConfirmedInTx = vi.fn().mockResolvedValue(cas);
  const markRevertedInTx = vi.fn().mockResolvedValue(cas);
  const markSubmittedOrConfirmingUnknownInTx = vi.fn().mockResolvedValue(cas);
  const repo = {
    findByProjectAndIdInTx: vi.fn().mockResolvedValue(row),
    recordConfirmingInTx,
    markConfirmedInTx,
    markRevertedInTx,
    markSubmittedOrConfirmingUnknownInTx,
  } as unknown as DeploymentsRepository;

  const getDescriptor = vi.fn().mockImplementation(() => {
    if (options.envError) {
      return Promise.resolve({
        ok: false,
        error: { category: "notFound", code: "PLATFORM_NOT_FOUND", message: "env down" },
      });
    }
    return Promise.resolve({
      ok: true,
      value: {
        id: envId,
        projectId,
        name: row.network === "local_hardhat" ? "Local" : "Sepolia",
        network: row.network,
        chainId: Number(row.chainId) as m1.EnvironmentDescriptor["chainId"],
        confirmations: options.confirmationsRequired ?? (row.network === "local_hardhat" ? 1 : 2),
        deployRuleSummary: "summary",
        connectionStatus: "reachable",
        activeWallet: null,
        watcherEnabled: false,
      },
    });
  });
  const environments: m1.EnvironmentReadService = {
    getDescriptor,
    listForProject: vi.fn(),
    getBalance: vi.fn(),
  };

  const rpcClient = {
    purpose: "deploy" as const,
    environmentId: envId,
    getTransactionReceipt: vi.fn().mockImplementation(() => {
      if (options.throwOnRpc) return Promise.reject(new Error("rpc timeout"));
      return Promise.resolve(
        options.receipt === undefined ? makeReceipt("success") : options.receipt,
      );
    }),
    getBlockNumber: vi.fn().mockResolvedValue(options.headBlock ?? 100n),
  };

  const clientFor = vi.fn().mockImplementation(() => {
    if (options.rpcError) {
      return Promise.resolve({
        ok: false,
        error: { category: "outcomeUnknown", code: "M1_RPC_UNREACHABLE", message: "rpc down" },
      });
    }
    return Promise.resolve({ ok: true, value: rpcClient as unknown as m1.DeployRpcClient });
  });
  const rpcFactory: m1.RpcClientFactory = { clientFor };

  const permissions: m5.PermissionService = {
    forJob: vi.fn().mockResolvedValue(ctx),
    can: vi.fn(),
    assertCan: vi.fn(),
    evaluateMany: vi.fn(),
  };

  const recordInTx = vi.fn().mockResolvedValue(undefined);
  const audit: m5.AuditService = {
    recordInTx,
    recordStandalone: vi.fn(),
    listRecentForProject: vi.fn(),
  };

  const publishInTx = vi.fn().mockResolvedValue(undefined);
  const notifications: m5.NotificationService = { publishInTx };

  const sendInTx = vi.fn().mockResolvedValue("queued-job");
  const queue: m1.QueueService = {
    register: vi.fn(),
    onDeadLetter: vi.fn(),
    sendInTx,
    deleteJob: vi.fn(),
    every: vi.fn(),
    providePeriodicPayloads: vi.fn(),
  };

  const handler = new ConfirmDeploymentHandler(
    db,
    repo,
    environments,
    queue,
    rpcFactory,
    permissions,
    audit,
    notifications,
  );

  return {
    handler,
    recordConfirmingInTx,
    markConfirmedInTx,
    markRevertedInTx,
    markSubmittedOrConfirmingUnknownInTx,
    getDescriptor,
    clientFor,
    recordInTx,
    publishInTx,
    sendInTx,
    ctx,
  };
}

describe("ConfirmDeploymentHandler (#228)", () => {
  it("[#228] confirms on Local (1 confirmation) in one transaction and enqueues m2.sync-registry", async () => {
    const {
      handler,
      markConfirmedInTx,
      recordInTx,
      publishInTx,
      sendInTx,
      getDescriptor,
      clientFor,
      ctx,
    } = makeHarness({
      row: makeRow({ network: "local_hardhat", stage: "submitted" }),
      confirmationsRequired: 1,
      headBlock: 100n,
    });

    await handler.handle(makeJob());

    expect(getDescriptor).toHaveBeenCalledWith(ctx, envId);
    expect(clientFor).toHaveBeenCalledWith(ctx, envId, "deploy");
    expect(markConfirmedInTx).toHaveBeenCalledOnce();
    expect(recordInTx).toHaveBeenCalledWith(
      expect.anything(),
      ctx,
      expect.objectContaining({ action: "m2.deployment.confirmed" }),
    );
    expect(publishInTx).toHaveBeenCalledWith(
      expect.anything(),
      ctx,
      expect.objectContaining({
        type: "deployment.confirmed",
        display: {
          title: "Deployment confirmed",
          body: "Escrow deployed on Local Hardhat.",
        },
      }),
    );
    expect(sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m2.sync-registry",
      expect.objectContaining({ deploymentAttemptId: attemptId }),
      { singletonKey: attemptId },
    );
  });

  it("[#228] Sepolia 1 confirmation stays confirming and re-enqueues with 10 s delay; 2 confirmations confirms", async () => {
    const firstPoll = makeHarness({
      row: makeRow({ network: "sepolia", chainId: 11155111n, stage: "submitted" }),
      confirmationsRequired: 2,
      headBlock: 100n,
    });
    await firstPoll.handler.handle(makeJob());

    expect(firstPoll.recordConfirmingInTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      {
        receipt: makeReceipt("success"),
        confirmations: 1n,
      },
    );
    expect(firstPoll.sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m2.confirm-deployment",
      makeJob().data,
      { startAfterSeconds: 10 },
    );
    expect(firstPoll.publishInTx).not.toHaveBeenCalled();

    const secondPoll = makeHarness({
      row: makeRow({ network: "sepolia", chainId: 11155111n, stage: "confirming" }),
      confirmationsRequired: 2,
      headBlock: 101n,
    });
    await secondPoll.handler.handle(makeJob());

    expect(secondPoll.markConfirmedInTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      {
        receipt: makeReceipt("success"),
        confirmations: 2n,
      },
    );
    expect(secondPoll.publishInTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        type: "deployment.confirmed",
        display: {
          title: "Deployment confirmed",
          body: "Escrow deployed on Sepolia.",
        },
      }),
    );
  });

  it("[#228] reverted receipt marks failed with reason reverted, audits, and notifies", async () => {
    const { handler, markRevertedInTx, recordInTx, publishInTx, sendInTx } = makeHarness({
      receipt: makeReceipt("reverted"),
      headBlock: 100n,
    });

    await handler.handle(makeJob());

    expect(markRevertedInTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ confirmations: 1n }),
      "Transaction reverted.",
    );
    expect(recordInTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        action: "m2.deployment.failed",
        details: expect.objectContaining({
          failureReason: "reverted",
          txHash,
        }) as unknown as Record<string, unknown>,
      }),
    );
    expect(publishInTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ type: "deployment.failed" }),
    );
    expect(sendInTx).not.toHaveBeenCalled();
  });

  it("[#228] does nothing when attempt is already confirmed, failed, or unknown", async () => {
    for (const status of ["confirmed", "failed", "unknown"] as const) {
      const { handler, markConfirmedInTx, getDescriptor, clientFor, sendInTx } = makeHarness({
        row: makeRow({ status, stage: null }),
      });
      await handler.handle(makeJob());
      expect(getDescriptor).not.toHaveBeenCalled();
      expect(clientFor).not.toHaveBeenCalled();
      expect(markConfirmedInTx).not.toHaveBeenCalled();
      expect(sendInTx).not.toHaveBeenCalled();
    }
  });

  it("[#228] does nothing else when CAS returns false", async () => {
    const { handler, recordInTx, publishInTx, sendInTx } = makeHarness({ casReturns: false });
    await handler.handle(makeJob());
    expect(recordInTx).not.toHaveBeenCalled();
    expect(publishInTx).not.toHaveBeenCalled();
    expect(sendInTx).not.toHaveBeenCalled();
  });

  it("[#228] missing receipt or RPC/env error re-enqueues before timeout and marks unknown after timeout", async () => {
    const rpcErr = makeHarness({
      row: makeRow({ network: "local_hardhat", submittedAt: new Date() }),
      rpcError: true,
    });
    await rpcErr.handler.handle(makeJob());
    expect(rpcErr.sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m2.confirm-deployment",
      makeJob().data,
      { startAfterSeconds: 2 },
    );

    const envErr = makeHarness({
      row: makeRow({ network: "local_hardhat", submittedAt: new Date() }),
      envError: true,
    });
    await envErr.handler.handle(makeJob());
    expect(envErr.sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m2.confirm-deployment",
      makeJob().data,
      { startAfterSeconds: 2 },
    );

    const timedOut = makeHarness({
      row: makeRow({
        network: "local_hardhat",
        submittedAt: new Date(Date.now() - 31_000),
      }),
      receipt: null,
    });
    await timedOut.handler.handle(makeJob());
    expect(timedOut.markSubmittedOrConfirmingUnknownInTx).toHaveBeenCalledOnce();
    expect(timedOut.recordInTx).not.toHaveBeenCalled();
    expect(timedOut.publishInTx).not.toHaveBeenCalled();
    expect(timedOut.sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m2.reconcile-deployment",
      expect.objectContaining({ deploymentAttemptId: attemptId }),
      { singletonKey: attemptId },
    );
  });

  it("[#228] confirming attempt past timeout keeps polling instead of becoming unknown", async () => {
    const { handler, markSubmittedOrConfirmingUnknownInTx, sendInTx } = makeHarness({
      row: makeRow({
        network: "local_hardhat",
        stage: "confirming",
        submittedAt: new Date(Date.now() - 31_000),
      }),
      throwOnRpc: true,
    });
    await handler.handle(makeJob());
    expect(markSubmittedOrConfirmingUnknownInTx).not.toHaveBeenCalled();
    expect(sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m2.confirm-deployment",
      makeJob().data,
      { startAfterSeconds: 2 },
    );
  });

  it("[#228] throws when a confirmed receipt is missing contractAddress", async () => {
    const receipt = { ...makeReceipt("success"), contractAddress: null };
    const { handler, markConfirmedInTx } = makeHarness({ receipt, headBlock: 100n });
    await expect(handler.handle(makeJob())).rejects.toThrow("missing contractAddress");
    expect(markConfirmedInTx).not.toHaveBeenCalled();
  });

  it("[#228] logs warning with attempt id and error name when pollChain throws", async () => {
    const { handler } = makeHarness({ throwOnRpc: true });
    const warn = vi.spyOn(
      (handler as unknown as { logger: { warn: (msg: string) => void } }).logger,
      "warn",
    );
    await handler.handle(makeJob());
    expect(warn).toHaveBeenCalledWith(`pollChain failed for attempt ${attemptId}: Error`);
  });

  it("[#228] dead-letter marks pending attempt unknown and enqueues m2.reconcile-deployment", async () => {
    const { handler, markSubmittedOrConfirmingUnknownInTx, sendInTx, recordInTx, publishInTx } =
      makeHarness({
        row: makeRow({ status: "pending", stage: "confirming" }),
      });
    await handler.recover({ ...makeJob(), sourceJobId: "src-1" as JobId });
    expect(markSubmittedOrConfirmingUnknownInTx).toHaveBeenCalledOnce();
    expect(sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m2.reconcile-deployment",
      expect.objectContaining({ deploymentAttemptId: attemptId }),
      { singletonKey: attemptId },
    );
    expect(recordInTx).not.toHaveBeenCalled();
    expect(publishInTx).not.toHaveBeenCalled();
  });
});
