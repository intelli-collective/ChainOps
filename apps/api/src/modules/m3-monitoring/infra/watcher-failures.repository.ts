import { Injectable } from "@nestjs/common";
import type { ProjectId, WatcherFailureId, WatcherId } from "@chainops/contracts";
import { and, desc, eq, getTableColumns, inArray, lt, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { failureIncidentStatus } from "../domain/watcher-backoff.js";
import { watcherContexts } from "./tables/watcher-contexts.table.js";
import { watcherFailures, type WatcherFailureRow } from "./tables/watcher-failures.table.js";
import { watchers } from "./tables/watchers.table.js";

export type { WatcherFailureRow } from "./tables/watcher-failures.table.js";
export type WatcherFailureWithWatcher = WatcherFailureRow & {
  readonly contractName: string | null;
  readonly contractAddress: string;
  readonly chainId: bigint;
};

@Injectable()
export class WatcherFailuresRepository {
  /** Locks the watcher's open incident of this type, if any, for the caller's transaction. */
  async openInTx(tx: Tx, watcherId: WatcherId, type: string): Promise<WatcherFailureRow | null> {
    return (
      (
        await tx
          .select()
          .from(watcherFailures)
          .where(
            and(
              eq(watcherFailures.watcherId, watcherId),
              eq(watcherFailures.type, type),
              inArray(watcherFailures.status, ["error", "retrying"]),
            ),
          )
          .for("update")
          .limit(1)
      )[0] ?? null
    );
  }
  /** Locks every open incident for a watcher, across failure types, for recovery. */
  async openForWatcherInTx(tx: Tx, watcherId: WatcherId): Promise<WatcherFailureRow[]> {
    return tx
      .select()
      .from(watcherFailures)
      .where(
        and(
          eq(watcherFailures.watcherId, watcherId),
          inArray(watcherFailures.status, ["error", "retrying"]),
        ),
      )
      .for("update");
  }
  async createInTx(
    tx: Tx,
    projectId: ProjectId,
    watcherId: WatcherId,
    type: string,
    at: Date,
    nextRetryAt: Date | null,
  ): Promise<WatcherFailureRow> {
    const [row] = await tx
      .insert(watcherFailures)
      .values({
        projectId,
        watcherId,
        type,
        status: "error",
        retryCount: 0n,
        firstFailedAt: at,
        lastFailedAt: at,
        nextRetryAt,
      })
      .returning();
    return row!;
  }
  /** Groups a repeated failure onto the open incident instead of creating a new one. */
  async groupInTx(
    tx: Tx,
    row: WatcherFailureRow,
    at: Date,
    nextRetryAt: Date | null,
  ): Promise<WatcherFailureRow> {
    const retryCount = row.retryCount + 1n;
    const [updated] = await tx
      .update(watcherFailures)
      .set({
        retryCount,
        status: failureIncidentStatus(retryCount),
        lastFailedAt: sql`greatest(${watcherFailures.lastFailedAt}, ${at})`,
        nextRetryAt,
      })
      .where(eq(watcherFailures.id, row.id))
      .returning();
    return updated!;
  }
  async recoverInTx(tx: Tx, row: WatcherFailureRow, at: Date): Promise<WatcherFailureRow> {
    const [updated] = await tx
      .update(watcherFailures)
      .set({ status: "recovered", recoveredAt: at, nextRetryAt: null })
      .where(eq(watcherFailures.id, row.id))
      .returning();
    return updated!;
  }
  private withWatcher(tx: Tx) {
    return tx
      .select({
        ...getTableColumns(watcherFailures),
        contractName: watcherContexts.contractName,
        contractAddress: watchers.contractAddress,
        chainId: watchers.chainId,
      })
      .from(watcherFailures)
      .innerJoin(watchers, eq(watcherFailures.watcherId, watchers.id))
      .leftJoin(watcherContexts, eq(watcherFailures.watcherId, watcherContexts.watcherId));
  }
  async pageInTx(
    tx: Tx,
    projectId: ProjectId,
    limit: number,
    cursor: WatcherFailureId | null,
  ): Promise<WatcherFailureWithWatcher[]> {
    return this.withWatcher(tx)
      .where(
        and(
          eq(watcherFailures.projectId, projectId),
          cursor ? lt(watcherFailures.id, cursor) : undefined,
        ),
      )
      .orderBy(desc(watcherFailures.id))
      .limit(limit);
  }
  async getInTx(
    tx: Tx,
    projectId: ProjectId,
    id: WatcherFailureId,
  ): Promise<WatcherFailureWithWatcher | null> {
    return (
      (
        await this.withWatcher(tx)
          .where(and(eq(watcherFailures.projectId, projectId), eq(watcherFailures.id, id)))
          .limit(1)
      )[0] ?? null
    );
  }
}
