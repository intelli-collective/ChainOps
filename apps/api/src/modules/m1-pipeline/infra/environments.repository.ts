import { Injectable } from "@nestjs/common";
import type {
  EnvironmentConnectionStatus,
  EnvironmentId,
  Network,
  ProjectId,
  UserId,
} from "@chainops/contracts";
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { deployerWallets } from "./tables/deployer-wallets.table.js";
import { environments } from "./tables/environments.table.js";

export type EnvironmentRow = typeof environments.$inferSelect;
export type DeployerWalletRow = typeof deployerWallets.$inferSelect;

export interface EnvironmentWithWallet {
  readonly env: EnvironmentRow;
  readonly wallet: DeployerWalletRow | undefined;
}

export interface InsertEnvironmentInput {
  readonly id: EnvironmentId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly network: Network;
  readonly chainId: bigint;
  readonly rpcUrlCiphertext: string | null;
  readonly explorerUrl: string | null;
  readonly confirmations: number;
  readonly deployRuleSummary: string;
  readonly isWatcherAutoStart: boolean;
  readonly connectionStatus: EnvironmentConnectionStatus;
  readonly connectionCheckedAt: Date;
  readonly createdByUserId: UserId;
}

export interface UpdateEnvironmentInput {
  readonly name?: string;
  readonly rpcUrlCiphertext?: string;
  readonly explorerUrl?: string | null;
  readonly isWatcherAutoStart?: boolean;
  readonly connectionStatus?: EnvironmentConnectionStatus;
  readonly connectionCheckedAt?: Date;
}

function isPgConstraintError(err: unknown): boolean {
  const code =
    (err as { code?: unknown; cause?: { code?: unknown } })?.code ??
    (err as { cause?: { code?: unknown } })?.cause?.code;
  return typeof code === "string" && (code.startsWith("22") || code.startsWith("23"));
}

@Injectable()
export class EnvironmentsRepository {
  async insertInTx(tx: Tx, input: InsertEnvironmentInput): Promise<EnvironmentRow | undefined> {
    try {
      const [row] = await tx
        .insert(environments)
        .values({
          id: input.id,
          projectId: input.projectId,
          name: input.name,
          network: input.network,
          chainId: input.chainId,
          rpcUrlCiphertext: input.rpcUrlCiphertext,
          explorerUrl: input.explorerUrl,
          confirmations: input.confirmations,
          deployRuleSummary: input.deployRuleSummary,
          isWatcherAutoStart: input.isWatcherAutoStart,
          connectionStatus: input.connectionStatus,
          connectionCheckedAt: input.connectionCheckedAt,
          createdByUserId: input.createdByUserId,
        })
        .onConflictDoNothing({ target: [environments.projectId, environments.name] })
        .returning();
      return row;
    } catch (err) {
      if (isPgConstraintError(err)) throw err;
      throw new UnavailableError("database");
    }
  }

  /** Returns `"name_taken"` on the (project, name) unique violation; `undefined` if the row is gone. */
  async updateInTx(
    tx: Tx,
    projectId: ProjectId,
    environmentId: EnvironmentId,
    input: UpdateEnvironmentInput,
  ): Promise<EnvironmentRow | "name_taken" | undefined> {
    try {
      const [row] = await tx
        .update(environments)
        .set({ ...input, updatedAt: new Date() })
        .where(and(eq(environments.projectId, projectId), eq(environments.id, environmentId)))
        .returning();
      return row;
    } catch (err) {
      const code =
        (err as { code?: unknown; cause?: { code?: unknown } })?.code ??
        (err as { cause?: { code?: unknown } })?.cause?.code;
      if (code === "23505") return "name_taken";
      if (isPgConstraintError(err)) throw err;
      throw new UnavailableError("database");
    }
  }

  async findByIdInTx(
    tx: Tx,
    projectId: ProjectId,
    environmentId: EnvironmentId,
  ): Promise<EnvironmentRow | undefined> {
    try {
      const [row] = await tx
        .select()
        .from(environments)
        .where(and(eq(environments.projectId, projectId), eq(environments.id, environmentId)))
        .limit(1);
      return row;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async listByProjectInTx(tx: Tx, projectId: ProjectId): Promise<ReadonlyArray<EnvironmentRow>> {
    try {
      return await tx
        .select()
        .from(environments)
        .where(eq(environments.projectId, projectId))
        .orderBy(asc(environments.createdAt));
    } catch {
      throw new UnavailableError("database");
    }
  }

  async findWithActiveWalletInTx(
    tx: Tx,
    environmentId: EnvironmentId,
  ): Promise<EnvironmentWithWallet | undefined> {
    try {
      const [row] = await tx
        .select({ env: environments, wallet: deployerWallets })
        .from(environments)
        .leftJoin(
          deployerWallets,
          and(
            eq(deployerWallets.environmentId, environments.id),
            eq(deployerWallets.status, "active"),
          ),
        )
        .where(eq(environments.id, environmentId))
        .limit(1);
      if (!row) return undefined;
      return { env: row.env, wallet: row.wallet ?? undefined };
    } catch {
      throw new UnavailableError("database");
    }
  }

  async listWithActiveWalletByProjectInTx(
    tx: Tx,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<EnvironmentWithWallet>> {
    try {
      const rows = await tx
        .select({ env: environments, wallet: deployerWallets })
        .from(environments)
        .leftJoin(
          deployerWallets,
          and(
            eq(deployerWallets.environmentId, environments.id),
            eq(deployerWallets.status, "active"),
          ),
        )
        .where(eq(environments.projectId, projectId))
        .orderBy(asc(environments.createdAt));
      return rows.map((row) => ({ env: row.env, wallet: row.wallet ?? undefined }));
    } catch {
      throw new UnavailableError("database");
    }
  }

  async setBalanceLowFlagInTx(
    tx: Tx,
    walletId: DeployerWalletRow["id"],
    flaggedAt: Date,
  ): Promise<DeployerWalletRow | undefined> {
    try {
      const [updated] = await tx
        .update(deployerWallets)
        .set({ balanceLowFlaggedAt: flaggedAt, updatedAt: flaggedAt })
        .where(and(eq(deployerWallets.id, walletId), isNull(deployerWallets.balanceLowFlaggedAt)))
        .returning();
      return updated;
    } catch {
      throw new UnavailableError("database");
    }
  }

  async clearBalanceLowFlagInTx(tx: Tx, walletId: DeployerWalletRow["id"]): Promise<void> {
    try {
      await tx
        .update(deployerWallets)
        .set({ balanceLowFlaggedAt: null, updatedAt: new Date() })
        .where(
          and(eq(deployerWallets.id, walletId), isNotNull(deployerWallets.balanceLowFlaggedAt)),
        );
    } catch {
      throw new UnavailableError("database");
    }
  }
}
