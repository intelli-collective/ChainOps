import { Injectable } from "@nestjs/common";
import type {
  EnvironmentConnectionStatus,
  EnvironmentId,
  Network,
  ProjectId,
  UserId,
} from "@chainops/contracts";
import { and, asc, eq } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { environments } from "./tables/environments.table.js";

export type EnvironmentRow = typeof environments.$inferSelect;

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
}
