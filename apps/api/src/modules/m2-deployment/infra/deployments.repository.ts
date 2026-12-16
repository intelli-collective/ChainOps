// M2 repository for deploy.deployments and deploy.transactions (T-28, T-29).
import { Injectable } from "@nestjs/common";
import type {
  Address,
  ChainId,
  DeploymentAttemptId,
  DeploymentFailureReason,
  DeploymentStatus,
  Hex,
  Network,
  ProjectId,
  TxHash,
} from "@chainops/contracts";
import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { deployments } from "./tables/deployments.table.js";
import { transactions } from "./tables/transactions.table.js";

export type DeploymentRow = typeof deployments.$inferSelect;
export type NewDeploymentRow = typeof deployments.$inferInsert;
export type TransactionRow = typeof transactions.$inferSelect;

@Injectable()
export class DeploymentsRepository {
  /** `undefined` when the wallet already has a Pending or Unknown attempt (BR-019). */
  async insertAttemptInTx(tx: Tx, input: NewDeploymentRow): Promise<DeploymentRow | undefined> {
    try {
      // The only unique index a new row can hit is deployments_one_unresolved_per_wallet.
      const [row] = await tx.insert(deployments).values(input).onConflictDoNothing().returning();
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }
  async findByIdInTx(
    tx: Tx,
    deploymentId: DeploymentAttemptId,
  ): Promise<DeploymentRow | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(deployments)
        .where(eq(deployments.id, deploymentId))
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async findByProjectAndIdInTx(
    tx: Tx,
    projectId: ProjectId,
    deploymentId: DeploymentAttemptId,
  ): Promise<DeploymentRow | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(deployments)
        .where(and(eq(deployments.projectId, projectId), eq(deployments.id, deploymentId)))
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async findTransactionByDeploymentInTx(
    tx: Tx,
    projectId: ProjectId,
    deploymentId: DeploymentAttemptId,
  ): Promise<TransactionRow | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(transactions)
        .where(
          and(eq(transactions.projectId, projectId), eq(transactions.deploymentId, deploymentId)),
        )
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async hasUnresolvedForWalletInTx(tx: Tx, chainId: ChainId, address: Address): Promise<boolean> {
    try {
      const [row] = await tx
        .select({ id: deployments.id })
        .from(deployments)
        .where(
          and(
            eq(deployments.chainId, BigInt(chainId)),
            eq(deployments.walletAddress, address.toLowerCase() as Address),
            inArray(deployments.status, ["pending", "unknown"]),
          ),
        )
        .limit(1);
      return row !== undefined;
    } catch {
      throw new UnavailableError("database");
    }
  }

  // The writes below are the submit job's compare-and-set steps (ADR-025 rule 4.2). Each returns
  // false when the attempt has already moved on, so a repeated or competing job changes nothing.

  async journalNonceInTx(tx: Tx, row: DeploymentRow, nonce: bigint): Promise<boolean> {
    return this.updateQueuedInTx(tx, row, isNull(deployments.rawSignedTx), { nonce });
  }

  /** Stores the signed bytes and the chain transaction before anything is broadcast. */
  async storeSignedInTx(
    tx: Tx,
    row: DeploymentRow,
    signed: { readonly rawTransaction: Hex; readonly txHash: TxHash; readonly from: Address },
    nonce: bigint,
  ): Promise<boolean> {
    const stored = await this.updateQueuedInTx(tx, row, isNull(deployments.rawSignedTx), {
      rawSignedTx: signed.rawTransaction,
      txHash: signed.txHash,
      signedAt: sql`now()`,
    });
    if (!stored) return false;
    try {
      await tx.insert(transactions).values({
        deploymentId: row.id,
        projectId: row.projectId,
        environmentId: row.environmentId,
        chainId: row.chainId,
        txHash: signed.txHash,
        signerAddress: signed.from,
        nonce,
      });
    } catch {
      throw new UnavailableError("database");
    }
    return true;
  }

  async markSubmittedInTx(tx: Tx, row: DeploymentRow): Promise<boolean> {
    return this.updateQueuedInTx(tx, row, isNotNull(deployments.rawSignedTx), {
      stage: "submitted",
      submittedAt: sql`now()`,
    });
  }

  async markUnknownInTx(tx: Tx, row: DeploymentRow): Promise<boolean> {
    return this.updateQueuedInTx(tx, row, isNotNull(deployments.rawSignedTx), {
      status: "unknown",
      stage: null,
      unknownAt: sql`now()`,
    });
  }

  /** Only an unsigned attempt can fail here; once bytes exist it may have been sent. */
  async markFailedInTx(
    tx: Tx,
    row: DeploymentRow,
    failureReason: DeploymentFailureReason,
    failureDetailCode: string | null,
  ): Promise<boolean> {
    return this.updateQueuedInTx(tx, row, isNull(deployments.rawSignedTx), {
      status: "failed",
      stage: null,
      failureReason,
      failureDetailCode,
      failedAt: sql`now()`,
    });
  }

  private async updateQueuedInTx(
    tx: Tx,
    row: DeploymentRow,
    rawState: SQL,
    values: PgUpdateSetSource<typeof deployments>,
  ): Promise<boolean> {
    try {
      const updated = await tx
        .update(deployments)
        .set({ ...values, updatedAt: sql`now()` })
        .where(
          and(
            eq(deployments.projectId, row.projectId),
            eq(deployments.id, row.id),
            eq(deployments.status, "pending"),
            eq(deployments.stage, "queued"),
            rawState,
          ),
        )
        .returning({ id: deployments.id });
      return updated.length === 1;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async listByProjectInTx(
    tx: Tx,
    projectId: ProjectId,
    limit: number,
    cursor?: { readonly createdAt: Date; readonly id: DeploymentAttemptId },
    filter: DeploymentListFilter = {},
  ): Promise<ReadonlyArray<DeploymentRow>> {
    try {
      const oldestFirst = filter.sort === "oldest";
      const conditions: SQL[] = [eq(deployments.projectId, projectId)];
      if (filter.status) conditions.push(eq(deployments.status, filter.status));
      if (filter.network) conditions.push(eq(deployments.network, filter.network));
      // The cursor carries milliseconds (JS Date) but the column has microseconds. Sort and compare
      // on the millisecond value so the key the cursor holds is the key the rows are ordered by.
      const createdMs = sql`date_trunc('milliseconds', ${deployments.createdAt})`;
      if (cursor) {
        const after = oldestFirst ? gt : lt;
        const keyset = or(
          after(createdMs, cursor.createdAt),
          and(sql`${createdMs} = ${cursor.createdAt}`, after(deployments.id, cursor.id)),
        );
        if (keyset) conditions.push(keyset);
      }
      const direction = oldestFirst ? asc : desc;
      return await tx
        .select()
        .from(deployments)
        .where(and(...conditions))
        .orderBy(direction(createdMs), direction(deployments.id))
        .limit(limit);
    } catch {
      throw new UnavailableError("database");
    }
  }
}

export interface DeploymentListFilter {
  readonly status?: DeploymentStatus;
  readonly network?: Network;
  readonly sort?: "newest" | "oldest";
}
