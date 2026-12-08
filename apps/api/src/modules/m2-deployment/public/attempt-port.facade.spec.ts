import type { Address, ChainId, DeploymentAttemptId, ProjectId } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type { DeploymentRow, DeploymentsRepository } from "../infra/deployments.repository.js";
import { AttemptPortFacade } from "./attempt-port.facade.js";

const PROJECT_ID = fx.project.chainVault.id;
const OTHER_PROJECT_ID = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const ATTEMPT_ID = "019ae000-0000-7000-8000-000000000e01" as DeploymentAttemptId;
const WALLET = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266" as Address;

function makeRow(overrides: Partial<DeploymentRow> = {}): DeploymentRow {
  const now = new Date("2026-12-08T00:00:00.000Z");
  return {
    id: ATTEMPT_ID,
    projectId: PROJECT_ID,
    runId: "019ae000-0000-7000-8000-000000000101" as DeploymentRow["runId"],
    artifactId: "019ae000-0000-7000-8000-000000000102" as DeploymentRow["artifactId"],
    artifactSha256: "a".repeat(64),
    environmentId: "019ae000-0000-7000-8000-000000000103" as DeploymentRow["environmentId"],
    network: "local_hardhat",
    chainId: 31337n,
    walletId: "019ae000-0000-7000-8000-000000000104",
    walletAddress: WALLET,
    walletGeneration: 1,
    contractName: "Escrow",
    constructorArgs: [],
    valueWei: 0n,
    gasLimit: 500_000n,
    maxFeePerGasWei: 2_000_000_000n,
    maxPriorityFeePerGasWei: 1_000_000_000n,
    maxCostWei: 1_000_000_000_000_000n,
    requestedByUserId: fx.user.pm.id,
    status: "pending",
    stage: "queued",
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
    correlationId: "corr-1",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makePort(rows: ReadonlyArray<DeploymentRow>) {
  const db = {
    withTransaction: <T>(op: (tx: Tx) => Promise<T>) => op({} as Tx),
  } as unknown as DatabaseService;
  const repo = {
    findByProjectAndIdInTx: (_tx: Tx, projectId: ProjectId, id: DeploymentAttemptId) =>
      Promise.resolve(rows.find((r) => r.projectId === projectId && r.id === id)),
    hasUnresolvedForWalletInTx: (_tx: Tx, chainId: ChainId, address: Address) =>
      Promise.resolve(
        rows.some(
          (r) =>
            r.chainId === BigInt(chainId) &&
            r.walletAddress === address.toLowerCase() &&
            (r.status === "pending" || r.status === "unknown"),
        ),
      ),
  } as unknown as DeploymentsRepository;
  return new AttemptPortFacade(db, repo);
}

describe("AttemptPortFacade (C-022)", () => {
  it("[AC-T-M2-003] isAwaitingSignature returns true only when pending+queued with no rawSignedTx in project scope", async () => {
    const port = makePort([makeRow()]);
    const ctx = { ...userCtx(fx.user.pm.id), projectId: PROJECT_ID };
    expect(await port.isAwaitingSignature(ctx, ATTEMPT_ID)).toBe(true);

    const otherCtx = { ...userCtx(fx.user.pm.id), projectId: OTHER_PROJECT_ID };
    expect(await port.isAwaitingSignature(otherCtx, ATTEMPT_ID)).toBe(false);

    const noProjectCtx = { ...userCtx(fx.user.pm.id), projectId: undefined };
    expect(await port.isAwaitingSignature(noProjectCtx, ATTEMPT_ID)).toBe(false);

    const signedPort = makePort([makeRow({ rawSignedTx: "0x02f8" })]);
    expect(await signedPort.isAwaitingSignature(ctx, ATTEMPT_ID)).toBe(false);

    const submittedPort = makePort([makeRow({ stage: "submitted", rawSignedTx: "0x02f8" })]);
    expect(await submittedPort.isAwaitingSignature(ctx, ATTEMPT_ID)).toBe(false);
  });

  it("[AC-T-M2-003] hasUnresolvedForWallet checks pending/unknown per chain and wallet", async () => {
    const port = makePort([makeRow({ status: "unknown", stage: null })]);
    const ctx = { ...userCtx(fx.user.pm.id), projectId: PROJECT_ID };
    expect(await port.hasUnresolvedForWallet(ctx, 31337, WALLET)).toBe(true);
    expect(await port.hasUnresolvedForWallet(ctx, 11155111, WALLET)).toBe(false);

    const confirmedPort = makePort([makeRow({ status: "confirmed", stage: null })]);
    expect(await confirmedPort.hasUnresolvedForWallet(ctx, 31337, WALLET)).toBe(false);
  });
});
