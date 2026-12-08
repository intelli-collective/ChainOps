import type { Address, DeploymentAttemptId, ProjectId } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { PermissionStandIn, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type {
  DeploymentRow,
  DeploymentsRepository,
  TransactionRow,
} from "../infra/deployments.repository.js";
import { decodeDeploymentCursor, DeploymentsQueryService } from "./deployments-query.service.js";

const PROJECT_ID = fx.project.chainVault.id;
const DEP_1 = "019ae000-0000-7000-8000-000000000e01" as DeploymentAttemptId;
const DEP_2 = "019ae000-0000-7000-8000-000000000e02" as DeploymentAttemptId;
const MISSING_DEP = "019ae000-0000-7000-8000-000000000e99" as DeploymentAttemptId;
const WALLET = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266" as Address;

function makeDeployment(id: DeploymentAttemptId, createdAt: Date): DeploymentRow {
  return {
    id,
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
    rawSignedTx: "0x02f8secret",
    txHash: null,
    signedAt: null,
    submittedAt: null,
    confirmedAt: null,
    failedAt: null,
    unknownAt: null,
    registrySyncStatus: null,
    registrySyncError: null,
    correlationId: "corr-1",
    createdAt,
    updatedAt: createdAt,
  };
}

function makeService(rows: DeploymentRow[], txRows: TransactionRow[] = []) {
  const db = {
    withTransaction: <T>(op: (tx: Tx) => Promise<T>) => op({} as Tx),
  } as unknown as DatabaseService;
  const repo = {
    listByProjectInTx: (
      _tx: Tx,
      projectId: ProjectId,
      limit: number,
      cursor?: { createdAt: Date; id: DeploymentAttemptId },
    ) => {
      const filtered = rows
        .filter((r) => r.projectId === projectId)
        .filter(
          (r) =>
            !cursor ||
            r.createdAt < cursor.createdAt ||
            (r.createdAt.getTime() === cursor.createdAt.getTime() && r.id < cursor.id),
        );
      return Promise.resolve(filtered.slice(0, limit));
    },
    findByProjectAndIdInTx: (_tx: Tx, projectId: ProjectId, id: DeploymentAttemptId) =>
      Promise.resolve(rows.find((r) => r.projectId === projectId && r.id === id)),
    findTransactionByDeploymentInTx: (_tx: Tx, projectId: ProjectId, id: DeploymentAttemptId) =>
      Promise.resolve(txRows.find((t) => t.projectId === projectId && t.deploymentId === id)),
  } as unknown as DeploymentsRepository;

  const permissions = new PermissionStandIn({ allow: ["project.view"] });
  return new DeploymentsQueryService(db, repo, permissions);
}

describe("DeploymentsQueryService", () => {
  it("[AC-T-M2-003] paginates with cursor, returns null transaction when none exists, and 404 on missing id", async () => {
    const rows = [
      makeDeployment(DEP_2, new Date("2026-12-08T02:00:00.000Z")),
      makeDeployment(DEP_1, new Date("2026-12-08T01:00:00.000Z")),
    ];
    const svc = makeService(rows);
    const ctx = { ...userCtx(fx.user.pm.id), projectId: PROJECT_ID };

    const page1 = await svc.listDeployments(ctx, PROJECT_ID, { limit: 1 });
    expect(page1.ok).toBe(true);
    if (!page1.ok) return;
    expect(page1.value.items.map((i) => i.id)).toEqual([DEP_2]);
    expect(page1.value.nextCursor).not.toBeNull();

    const cursor = decodeDeploymentCursor(page1.value.nextCursor!);
    expect(cursor).not.toBeNull();
    const page2 = await svc.listDeployments(ctx, PROJECT_ID, { limit: 1, cursor: cursor! });
    expect(page2.ok).toBe(true);
    if (page2.ok) {
      expect(page2.value.items.map((i) => i.id)).toEqual([DEP_1]);
      expect(page2.value.nextCursor).toBeNull();
    }

    expect(decodeDeploymentCursor("not-valid-base64")).toBeNull();

    const detail = await svc.getDeployment(ctx, PROJECT_ID, DEP_1);
    expect(detail.ok).toBe(true);
    if (detail.ok) {
      expect(detail.value.transaction).toBeNull();
      expect(JSON.stringify(detail.value)).not.toContain("0x02f8secret");
    }

    const missing = await svc.getDeployment(ctx, PROJECT_ID, MISSING_DEP);
    expect(missing).toMatchObject({ ok: false, error: { code: "PLATFORM_NOT_FOUND" } });
  });
});
