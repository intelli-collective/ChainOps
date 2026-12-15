// M2 repository for deploy.deployments and deploy.transactions (T-28, T-29).
import { Injectable } from "@nestjs/common";
import type {
  Address,
  ChainId,
  DeploymentAttemptId,
  DeploymentStatus,
  Network,
  ProjectId,
} from "@chainops/contracts";
import { and, asc, desc, eq, gt, inArray, lt, or, type SQL, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { deployments } from "./tables/deployments.table.js";
import { transactions } from "./tables/transactions.table.js";

export type DeploymentRow = typeof deployments.$inferSelect;
export type NewDeploymentRow = typeof deployments.$inferInsert;
export type TransactionRow = typeof transactions.$inferSelect;

@Injectable()
export class DeploymentsRepository {
  async insertAttemptInTx(tx: Tx, input: NewDeploymentRow): Promise<DeploymentRow> {
    try {
      const [row] = await tx.insert(deployments).values(input).returning();
      if (!row) throw new UnavailableError("database");
      return row;
    } catch (err) {
      if (err instanceof UnavailableError) throw err;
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
