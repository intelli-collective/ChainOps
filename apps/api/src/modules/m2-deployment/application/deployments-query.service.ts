// Deployments HTTP reads (M2.3.F01, T-M2-003): project.view check, decimal-string wei, no rawSignedTx.
import { Inject, Injectable } from "@nestjs/common";
import {
  type Address,
  type BlockHash,
  type CallContext,
  type DeploymentAttemptId,
  type DeploymentFailureReason,
  type DeploymentStage,
  type DeploymentStatus,
  type EnvironmentId,
  type IsoUtcString,
  m5,
  type Network,
  type Page,
  type ProjectId,
  type ReceiptStatus,
  type RegistrySyncStatus,
  type Result,
  type RunId,
  type TxHash,
  type UserId,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import {
  type DeploymentRow,
  type DeploymentListFilter,
  DeploymentsRepository,
  type TransactionRow,
} from "../infra/deployments.repository.js";

export interface DeploymentSummary {
  readonly id: DeploymentAttemptId;
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly environmentId: EnvironmentId;
  readonly network: Network;
  readonly chainId: string;
  readonly walletAddress: Address;
  readonly walletGeneration: number;
  readonly contractName: string;
  readonly status: DeploymentStatus;
  readonly stage: DeploymentStage | null;
  readonly failureReason: DeploymentFailureReason | null;
  readonly failureDetailCode: string | null;
  readonly errorMessage: string | null;
  readonly txHash: TxHash | null;
  readonly registrySyncStatus: RegistrySyncStatus | null;
  readonly requestedByUserId: UserId;
  readonly createdAt: IsoUtcString;
  readonly updatedAt: IsoUtcString;
}

export interface DeploymentTransactionView {
  readonly id: string;
  readonly txHash: TxHash;
  readonly signerAddress: Address;
  readonly nonce: string;
  readonly blockNumber: string | null;
  readonly blockHash: BlockHash | null;
  readonly confirmations: string | null;
  readonly receiptStatus: ReceiptStatus | null;
  readonly gasUsed: string | null;
  readonly effectiveGasPriceWei: string | null;
  readonly feeWei: string | null;
  readonly receiptAt: IsoUtcString | null;
}

export interface DeploymentDetail extends DeploymentSummary {
  readonly artifactId: string;
  readonly artifactSha256: string;
  readonly constructorArgs: unknown;
  readonly valueWei: string;
  readonly gasLimit: string;
  readonly maxFeePerGasWei: string;
  readonly maxPriorityFeePerGasWei: string;
  readonly maxCostWei: string;
  readonly nonce: string | null;
  readonly signedAt: IsoUtcString | null;
  readonly submittedAt: IsoUtcString | null;
  readonly confirmedAt: IsoUtcString | null;
  readonly failedAt: IsoUtcString | null;
  readonly unknownAt: IsoUtcString | null;
  readonly registrySyncError: string | null;
  readonly transaction: DeploymentTransactionView | null;
}

export interface DeploymentCursor {
  readonly createdAt: Date;
  readonly id: DeploymentAttemptId;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const deploymentNotFound = (): Result<never> =>
  fail("notFound", "PLATFORM_NOT_FOUND", "Deployment not found.");

const iso = (value: Date | null): IsoUtcString | null =>
  value === null ? null : (value.toISOString() as IsoUtcString);

export function encodeDeploymentCursor(row: DeploymentRow): string {
  return Buffer.from(JSON.stringify({ t: row.createdAt.toISOString(), id: row.id })).toString(
    "base64url",
  );
}

export function decodeDeploymentCursor(cursor: string): DeploymentCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
      t?: unknown;
      id?: unknown;
    };
    if (typeof parsed.t !== "string" || typeof parsed.id !== "string") return null;
    if (!UUID_REGEX.test(parsed.id)) return null;
    const createdAt = new Date(parsed.t);
    if (Number.isNaN(createdAt.getTime())) return null;
    return { createdAt, id: parsed.id as DeploymentAttemptId };
  } catch {
    return null;
  }
}

function toSummary(row: DeploymentRow): DeploymentSummary {
  return {
    id: row.id,
    projectId: row.projectId,
    runId: row.runId,
    environmentId: row.environmentId,
    network: row.network,
    chainId: String(row.chainId),
    walletAddress: row.walletAddress,
    walletGeneration: row.walletGeneration,
    contractName: row.contractName,
    status: row.status,
    stage: row.stage ?? null,
    failureReason: row.failureReason ?? null,
    failureDetailCode: row.failureDetailCode ?? null,
    errorMessage: row.errorMessage ?? null,
    txHash: row.txHash ?? null,
    registrySyncStatus: row.registrySyncStatus ?? null,
    requestedByUserId: row.requestedByUserId,
    createdAt: row.createdAt.toISOString() as IsoUtcString,
    updatedAt: row.updatedAt.toISOString() as IsoUtcString,
  };
}

function toTransactionView(txRow: TransactionRow): DeploymentTransactionView {
  return {
    id: txRow.id,
    txHash: txRow.txHash,
    signerAddress: txRow.signerAddress,
    nonce: String(txRow.nonce),
    blockNumber: txRow.blockNumber !== null ? String(txRow.blockNumber) : null,
    blockHash: txRow.blockHash ?? null,
    confirmations: txRow.confirmations !== null ? String(txRow.confirmations) : null,
    receiptStatus: txRow.receiptStatus ?? null,
    gasUsed: txRow.gasUsed !== null ? String(txRow.gasUsed) : null,
    effectiveGasPriceWei:
      txRow.effectiveGasPriceWei !== null ? String(txRow.effectiveGasPriceWei) : null,
    feeWei: txRow.feeWei !== null ? String(txRow.feeWei) : null,
    receiptAt: iso(txRow.receiptAt),
  };
}

function toDetail(row: DeploymentRow, txRow: TransactionRow | undefined): DeploymentDetail {
  return {
    ...toSummary(row),
    artifactId: row.artifactId,
    artifactSha256: row.artifactSha256,
    constructorArgs: row.constructorArgs,
    valueWei: String(row.valueWei),
    gasLimit: String(row.gasLimit),
    maxFeePerGasWei: String(row.maxFeePerGasWei),
    maxPriorityFeePerGasWei: String(row.maxPriorityFeePerGasWei),
    maxCostWei: String(row.maxCostWei),
    nonce: row.nonce !== null ? String(row.nonce) : null,
    signedAt: iso(row.signedAt),
    submittedAt: iso(row.submittedAt),
    confirmedAt: iso(row.confirmedAt),
    failedAt: iso(row.failedAt),
    unknownAt: iso(row.unknownAt),
    registrySyncError: row.registrySyncError ?? null,
    transaction: txRow ? toTransactionView(txRow) : null,
  };
}

@Injectable()
export class DeploymentsQueryService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: DeploymentsRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
  ) {}

  async listDeployments(
    ctx: CallContext,
    projectId: ProjectId,
    page: { readonly limit: number; readonly cursor?: DeploymentCursor } & DeploymentListFilter,
  ): Promise<Result<Page<DeploymentSummary>>> {
    if (!(await this.canView(ctx, projectId))) return deploymentNotFound();
    const rows = await this.db.withTransaction((tx) =>
      this.repo.listByProjectInTx(tx, projectId, page.limit + 1, page.cursor, {
        ...(page.status ? { status: page.status } : {}),
        ...(page.network ? { network: page.network } : {}),
        ...(page.sort ? { sort: page.sort } : {}),
      }),
    );
    const items = rows.slice(0, page.limit);
    const last = items.at(-1);
    return ok({
      items: items.map(toSummary),
      nextCursor: rows.length > page.limit && last ? encodeDeploymentCursor(last) : null,
    });
  }

  async getDeployment(
    ctx: CallContext,
    projectId: ProjectId,
    deploymentId: DeploymentAttemptId,
  ): Promise<Result<DeploymentDetail>> {
    if (!(await this.canView(ctx, projectId))) return deploymentNotFound();
    return this.db.withTransaction(async (tx) => {
      const row = await this.repo.findByProjectAndIdInTx(tx, projectId, deploymentId);
      if (!row) return deploymentNotFound();
      const txRow = await this.repo.findTransactionByDeploymentInTx(tx, projectId, deploymentId);
      return ok(toDetail(row, txRow));
    });
  }

  private async canView(ctx: CallContext, projectId: ProjectId): Promise<boolean> {
    const decision = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    return decision.allowed;
  }
}
