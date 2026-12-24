import { Injectable } from "@nestjs/common";
import type { ProjectId, WatcherState } from "@chainops/contracts";
import { and, asc, eq, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { watchers } from "./tables/watchers.table.js";
import { watcherContexts } from "./tables/watcher-contexts.table.js";
import { watcherSubscriptions } from "./tables/watcher-subscriptions.table.js";
import { contractEvents } from "./tables/contract-events.table.js";

export type WatcherStateCounts = {
  readonly state: WatcherState;
  readonly count: number;
  // The pg driver returns bigint aggregates as strings outside of a mapped column.
  readonly minLastIndexedBlock: string | null;
};
export type ThroughputRow = {
  readonly hour: Date;
  readonly eventName: string | null;
  readonly count: number;
};
export type MonitoredContractRow = {
  readonly watcherId: string;
  readonly contractName: string;
  readonly contractAddress: string;
  readonly chainId: bigint;
  readonly eventCount: number;
  readonly lastIndexedBlock: bigint | null;
  readonly state: WatcherState;
};

@Injectable()
export class OverviewRepository {
  async networksInTx(tx: Tx, projectId: ProjectId): Promise<string[]> {
    const rows = await tx
      .selectDistinct({ chainId: watchers.chainId })
      .from(watchers)
      .where(eq(watchers.projectId, projectId))
      .orderBy(asc(watchers.chainId));
    return rows.map((row) => row.chainId.toString());
  }
  async stateCountsInTx(
    tx: Tx,
    projectId: ProjectId,
    chainId: bigint,
  ): Promise<WatcherStateCounts[]> {
    return tx
      .select({
        state: watchers.state,
        count: sql<number>`count(*)::int`,
        minLastIndexedBlock: sql<string | null>`min(${watchers.lastIndexedBlock})`,
      })
      .from(watchers)
      .where(and(eq(watchers.projectId, projectId), eq(watchers.chainId, chainId)))
      .groupBy(watchers.state);
  }
  /** FR-M3-027: valid (non-invalidated) events indexed in the past 24 hours, UTC. */
  async eventsIndexed24hInTx(tx: Tx, projectId: ProjectId, chainId: bigint): Promise<number> {
    const rows = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(contractEvents)
      .innerJoin(watchers, eq(watchers.id, contractEvents.watcherId))
      .where(
        and(
          eq(watchers.projectId, projectId),
          eq(watchers.chainId, chainId),
          eq(contractEvents.isInvalidated, false),
          sql`${contractEvents.blockTime} >= now() - interval '24 hours'`,
        ),
      );
    return rows[0]?.count ?? 0;
  }
  /** FR-M3-031: hourly buckets (UTC) by event type, past 24 hours. */
  async throughputInTx(tx: Tx, projectId: ProjectId, chainId: bigint): Promise<ThroughputRow[]> {
    return tx
      .select({
        hour: sql<Date>`date_trunc('hour', ${contractEvents.blockTime}, 'UTC')`.mapWith((value) =>
          value instanceof Date ? value : new Date(String(value)),
        ),
        eventName: contractEvents.eventName,
        count: sql<number>`count(*)::int`,
      })
      .from(contractEvents)
      .innerJoin(watchers, eq(watchers.id, contractEvents.watcherId))
      .where(
        and(
          eq(watchers.projectId, projectId),
          eq(watchers.chainId, chainId),
          eq(contractEvents.isInvalidated, false),
          sql`${contractEvents.blockTime} >= now() - interval '24 hours'`,
        ),
      )
      .groupBy(sql`1`, contractEvents.eventName);
  }
  async monitoredContractsInTx(
    tx: Tx,
    projectId: ProjectId,
    chainId: bigint,
    limit: number,
  ): Promise<{ readonly items: MonitoredContractRow[]; readonly total: number }> {
    const [items, totalRows] = await Promise.all([
      tx
        .select({
          watcherId: watchers.id,
          contractName: watcherContexts.contractName,
          contractAddress: watchers.contractAddress,
          chainId: watchers.chainId,
          eventCount: sql<number>`(select count(*)::int from ${watcherSubscriptions} where ${watcherSubscriptions.watcherId} = ${watchers.id} and ${watcherSubscriptions.enabled} = true)`,
          lastIndexedBlock: watchers.lastIndexedBlock,
          state: watchers.state,
        })
        .from(watchers)
        .innerJoin(watcherContexts, eq(watcherContexts.watcherId, watchers.id))
        .where(and(eq(watchers.projectId, projectId), eq(watchers.chainId, chainId)))
        .orderBy(asc(watcherContexts.contractName), asc(watchers.id))
        .limit(limit),
      tx
        .select({ count: sql<number>`count(*)::int` })
        .from(watchers)
        .where(and(eq(watchers.projectId, projectId), eq(watchers.chainId, chainId))),
    ]);
    return { items, total: totalRows[0]?.count ?? 0 };
  }
}
