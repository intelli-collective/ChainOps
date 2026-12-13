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
  type RegistryEntryId,
  type RunId,
  type TxHash,
  type UserId,
} from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type {
  DeploymentRow,
  DeploymentsRepository,
  TransactionRow,
} from "../infra/deployments.repository.js";
import type {
  RegistryEntryRow,
  RegistrySyncRepository,
} from "../infra/registry-sync.repository.js";
import { SyncRegistryHandler } from "./sync-registry.handler.js";

const projectId = "019ae000-0000-7000-8000-000000000001" as ProjectId;
const orgId = "019ae000-0000-7000-8000-000000000002" as OrganizationId;
const envId = "019ae000-0000-7000-8000-000000000003" as EnvironmentId;
const attemptId = "019ae000-0000-7000-8000-000000000004" as DeploymentAttemptId;
const runId = "019ae000-0000-7000-8000-000000000005" as RunId;
const userId = "019ae000-0000-7000-8000-000000000006" as UserId;
const entryId = "019ae000-0000-7000-8000-000000000009" as RegistryEntryId;
const oldEntryId = "019ae000-0000-7000-8000-000000000010" as RegistryEntryId;
const txHash = ("0x" + "aa".repeat(32)) as TxHash;
const blockHash = ("0x" + "bb".repeat(32)) as BlockHash;
const contractAddress = ("0x" + "cc".repeat(20)) as Address;

function makeAttempt(overrides: Partial<DeploymentRow> = {}): DeploymentRow {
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
    status: "confirmed",
    stage: null,
    failureReason: null,
    failureDetailCode: null,
    errorMessage: null,
    nonce: 1n,
    rawSignedTx: "0xdeadbeef",
    txHash,
    signedAt: new Date(),
    submittedAt: new Date(),
    confirmedAt: new Date(),
    failedAt: null,
    unknownAt: null,
    registrySyncStatus: "sync_pending",
    registrySyncError: null,
    correlationId: "corr-244",
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeTxRow(overrides: Partial<TransactionRow> = {}): TransactionRow {
  return {
    id: "019ae000-0000-7000-8000-000000000011",
    deploymentId: attemptId,
    projectId,
    environmentId: envId,
    chainId: 31337n,
    txHash,
    signerAddress: ("0x" + "11".repeat(20)) as Address,
    nonce: 1n,
    blockNumber: 42n,
    blockHash,
    confirmations: 1n,
    receiptStatus: "success",
    gasUsed: 120_000n,
    effectiveGasPriceWei: 2_000_000_000n,
    feeWei: 240_000_000_000_000n,
    receipt: { contractAddress },
    createdAt: new Date(),
    receiptAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeEntry(overrides: Partial<RegistryEntryRow> = {}): RegistryEntryRow {
  return {
    id: entryId,
    projectId,
    deploymentId: attemptId,
    runId,
    artifactId: "019ae000-0000-7000-8000-000000000007" as RegistryEntryRow["artifactId"],
    environmentId: envId,
    network: "local_hardhat",
    chainId: 31337n,
    contractName: "Escrow",
    version: 1,
    address: contractAddress,
    txHash,
    deployBlockNumber: 42n,
    deployBlockHash: blockHash,
    status: "active",
    supersededByEntryId: null,
    supersededAt: null,
    resetDetectedAt: null,
    registeredAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function makeJob(): m1.JobContext<"m2.sync-registry"> {
  return {
    id: "job-1" as JobId,
    queue: "m2.sync-registry",
    retryCount: 0,
    data: {
      v: 1,
      correlationId: "corr-244" as CorrelationId,
      actor: { kind: "system", component: "m2.registry-sync" },
      orgId,
      projectId,
      deploymentAttemptId: attemptId,
    },
  };
}

function makeHarness(
  options: {
    existing?: RegistryEntryRow;
    attempt?: DeploymentRow;
    txRow?: TransactionRow;
    watcherAutoStart?: boolean;
    supersededEntryId?: RegistryEntryId | null;
    casReturns?: boolean;
    code?: string;
    rpcOk?: boolean;
  } = {},
) {
  const attempt = options.attempt ?? makeAttempt();
  const txRow = options.txRow ?? makeTxRow();
  const ctx: CallContext = {
    actor: { kind: "system", component: "m2.registry-sync" },
    organizationId: orgId,
    projectId,
    correlationId: "corr-244" as CorrelationId,
  };

  const db = {
    withTransaction: <T>(op: (tx: Tx) => Promise<T>) => op({} as Tx),
  } as unknown as DatabaseService;

  const deploymentsRepo = {
    findByProjectAndIdInTx: vi.fn().mockResolvedValue(attempt),
    findTransactionByDeploymentInTx: vi.fn().mockResolvedValue(txRow),
  } as unknown as DeploymentsRepository;

  const markSyncRegisteredInTx = vi.fn().mockResolvedValue(options.casReturns ?? true);
  const markSyncFailedInTx = vi.fn().mockResolvedValue(options.casReturns ?? true);
  const registerEntryInTx = vi.fn().mockResolvedValue({
    entry: makeEntry(),
    supersededEntryId: options.supersededEntryId ?? null,
  });

  const registrySyncRepo = {
    findExistingEntryByDeploymentInTx: vi.fn().mockResolvedValue(options.existing),
    markSyncRegisteredInTx,
    markSyncFailedInTx,
    registerEntryInTx,
  } as unknown as RegistrySyncRepository;

  const getDescriptor = vi.fn().mockResolvedValue({
    ok: true,
    value: {
      id: envId,
      projectId,
      name: "Local",
      network: "local_hardhat",
      chainId: 31337,
      confirmations: 1,
      explorerUrl: null,
      watcherAutoStart: options.watcherAutoStart ?? true,
      walletAddress: null,
      walletId: null,
      walletGeneration: 1,
      connectionStatus: "reachable",
      deploymentRulesSummary: "summary",
    },
  });
  const environments: m1.EnvironmentReadService = {
    getDescriptor,
    listForProject: vi.fn(),
    getBalance: vi.fn(),
  };

  const sendInTx = vi.fn().mockResolvedValue("queued-job");
  const queue: m1.QueueService = {
    register: vi.fn(),
    onDeadLetter: vi.fn(),
    sendInTx,
    deleteJob: vi.fn(),
    every: vi.fn(),
    providePeriodicPayloads: vi.fn(),
  };

  const getCode = vi.fn().mockResolvedValue(options.code ?? "0x6001");
  const clientFor = vi
    .fn()
    .mockResolvedValue(
      options.rpcOk === false
        ? { ok: false, error: { category: "dependency", code: "RPC_UNAVAILABLE", message: "down" } }
        : { ok: true, value: { getCode } },
    );
  const rpcFactory = { clientFor } as unknown as m1.RpcClientFactory;

  const permissions: m5.PermissionService = {
    forJob: vi.fn().mockResolvedValue(ctx),
    can: vi.fn(),
    assertCan: vi.fn(),
    evaluateMany: vi.fn(),
  };

  const handler = new SyncRegistryHandler(
    db,
    deploymentsRepo,
    registrySyncRepo,
    environments,
    queue,
    rpcFactory,
    permissions,
  );

  return {
    handler,
    markSyncRegisteredInTx,
    markSyncFailedInTx,
    registerEntryInTx,
    getDescriptor,
    sendInTx,
    getCode,
    ctx,
  };
}

describe("SyncRegistryHandler (#244)", () => {
  it("[AC-#244-03] registers v1 and sends m3.init-watcher without m3.stop-watcher when watcherAutoStart is true", async () => {
    const { handler, markSyncRegisteredInTx, registerEntryInTx, sendInTx } = makeHarness({
      watcherAutoStart: true,
      supersededEntryId: null,
    });

    await handler.handle(makeJob());

    expect(markSyncRegisteredInTx).toHaveBeenCalledOnce();
    expect(registerEntryInTx).toHaveBeenCalledOnce();
    expect(sendInTx).toHaveBeenCalledTimes(1);
    expect(sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m3.init-watcher",
      expect.objectContaining({
        actor: { kind: "system", component: "m3.watcher" },
        registryEntryId: entryId,
        deploymentAttemptId: attemptId,
        contractAddress,
        deployBlockNumber: "42",
      }),
      { singletonKey: entryId },
    );
  });

  it("[AC-#244-03] sends m3.stop-watcher for superseded entry and skips m3.init-watcher when watcherAutoStart is false", async () => {
    const { handler, sendInTx } = makeHarness({
      watcherAutoStart: false,
      supersededEntryId: oldEntryId,
    });

    await handler.handle(makeJob());

    expect(sendInTx).toHaveBeenCalledTimes(1);
    expect(sendInTx).toHaveBeenCalledWith(
      expect.anything(),
      "m3.stop-watcher",
      expect.objectContaining({
        actor: { kind: "system", component: "m3.watcher" },
        registryEntryId: oldEntryId,
        reason: "superseded",
      }),
      { singletonKey: `stop:${oldEntryId}:superseded` },
    );
  });

  it("[AC-#244-01] replay: does nothing when entry already exists or attempt is not confirmed + sync_pending", async () => {
    const replay = makeHarness({ existing: makeEntry() });
    await replay.handler.handle(makeJob());
    expect(replay.markSyncRegisteredInTx).not.toHaveBeenCalled();
    expect(replay.getDescriptor).not.toHaveBeenCalled();

    const wrongState = makeHarness({
      attempt: makeAttempt({ registrySyncStatus: "registered" }),
    });
    await wrongState.handler.handle(makeJob());
    expect(wrongState.markSyncRegisteredInTx).not.toHaveBeenCalled();
  });

  it("[#244] dead-letter marks sync_pending -> sync_failed without redeploying", async () => {
    const { handler, markSyncFailedInTx, sendInTx } = makeHarness();
    await handler.recover({ ...makeJob(), sourceJobId: "src-1" as JobId });
    expect(markSyncFailedInTx).toHaveBeenCalledWith(expect.anything(), projectId, attemptId);
    expect(sendInTx).not.toHaveBeenCalled();
  });

  it("[AC-#259-01] registers when the address has contract code", async () => {
    const { handler, getCode, registerEntryInTx } = makeHarness({ code: "0x6001" });
    await handler.handle(makeJob());
    expect(getCode).toHaveBeenCalledWith(contractAddress);
    expect(registerEntryInTx).toHaveBeenCalledTimes(1);
  });

  it("[AC-#259-02] throws and creates no entry or jobs when there is no code at the address", async () => {
    const { handler, markSyncRegisteredInTx, registerEntryInTx, sendInTx } = makeHarness({
      code: "0x",
    });
    await expect(handler.handle(makeJob())).rejects.toThrow(/No contract code/);
    expect(markSyncRegisteredInTx).not.toHaveBeenCalled();
    expect(registerEntryInTx).not.toHaveBeenCalled();
    expect(sendInTx).not.toHaveBeenCalled();
  });

  it("[AC-#259-03] throws (so the job retries) when no RPC client is available", async () => {
    const { handler, registerEntryInTx } = makeHarness({ rpcOk: false });
    await expect(handler.handle(makeJob())).rejects.toThrow(/No RPC client/);
    expect(registerEntryInTx).not.toHaveBeenCalled();
  });

  it("[AC-#259-04] a replay of an already registered deployment makes no RPC call", async () => {
    const { handler, getCode } = makeHarness({ existing: makeEntry() });
    await handler.handle(makeJob());
    expect(getCode).not.toHaveBeenCalled();
  });
});
