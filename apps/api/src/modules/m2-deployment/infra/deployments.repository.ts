// M2 repository for deploy.deployments and deploy.transactions (T-28, T-29).
import { Injectable } from "@nestjs/common";
import type { Address, ChainId, DeploymentAttemptId, ProjectId } from "@chainops/contracts";
import { and, desc, eq, inArray, lt, or } from "drizzle-orm";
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
  ): Promise<ReadonlyArray<DeploymentRow>> {
    try {
      const whereClause = cursor
        ? and(
            eq(deployments.projectId, projectId),
            or(
              lt(deployments.createdAt, cursor.createdAt),
              and(eq(deployments.createdAt, cursor.createdAt), lt(deployments.id, cursor.id)),
            ),
          )
        : eq(deployments.projectId, projectId);
      return await tx
        .select()
        .from(deployments)
        .where(whereClause)
        .orderBy(desc(deployments.createdAt), desc(deployments.id))
        .limit(limit);
    } catch {
      throw new UnavailableError("database");
    }
  }
}
