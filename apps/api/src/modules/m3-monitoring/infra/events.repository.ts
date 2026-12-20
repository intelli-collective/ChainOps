import { Injectable } from "@nestjs/common";
import { and, asc, desc, eq, gt, isNull, lt, or, sql, getTableColumns } from "drizzle-orm";
import type {
  ArtifactId,
  BlockHash,
  ProjectId,
  RegistryEntryId,
  WatcherId,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { contractEvents } from "./tables/contract-events.table.js";
import { watchers } from "./tables/watchers.table.js";
import { watcherContexts } from "./tables/watcher-contexts.table.js";

export type EventInsert = typeof contractEvents.$inferInsert;
export type EventRecord = typeof contractEvents.$inferSelect & {
  projectId: ProjectId;
  registryEntryId: RegistryEntryId;
  contractAddress: string;
  chainId: bigint;
  artifactId: ArtifactId;
  contractName: string;
};
const selection = {
  ...getTableColumns(contractEvents),
  projectId: watchers.projectId,
  registryEntryId: watchers.registryEntryId,
  contractAddress: watchers.contractAddress,
  chainId: watchers.chainId,
  artifactId: watcherContexts.artifactId,
  contractName: watcherContexts.contractName,
};
@Injectable()
export class EventsRepository {
  async pageInTx(
    tx: Tx,
    projectId: ProjectId,
    limit: number,
    after?: { time: Date; id: string },
  ): Promise<EventRecord[]> {
    return tx
      .select(selection)
      .from(contractEvents)
      .innerJoin(watchers, eq(watchers.id, contractEvents.watcherId))
      .innerJoin(watcherContexts, eq(watcherContexts.watcherId, watchers.id))
      .where(
        and(
          eq(watchers.projectId, projectId),
          after
            ? or(
                lt(contractEvents.blockTime, after.time),
                and(eq(contractEvents.blockTime, after.time), lt(contractEvents.id, after.id)),
              )
            : undefined,
        ),
      )
      .orderBy(desc(contractEvents.blockTime), desc(contractEvents.id))
      .limit(limit);
  }
  async getInTx(tx: Tx, projectId: ProjectId, eventId: string): Promise<EventRecord | null> {
    return (
      (
        await tx
          .select(selection)
          .from(contractEvents)
          .innerJoin(watchers, eq(watchers.id, contractEvents.watcherId))
          .innerJoin(watcherContexts, eq(watcherContexts.watcherId, watchers.id))
          .where(and(eq(watchers.projectId, projectId), eq(contractEvents.id, eventId)))
          .limit(1)
      )[0] ?? null
    );
  }
  /** Caller holds the project lifecycle lock. Events and checkpoint share this transaction. */
  async neighborsInTx(
    tx: Tx,
    projectId: ProjectId,
    row: EventRecord,
  ): Promise<{ previousId: string | null; nextId: string | null }> {
    const base = () =>
      tx
        .select({ id: contractEvents.id })
        .from(contractEvents)
        .innerJoin(watchers, eq(watchers.id, contractEvents.watcherId));
    const previous = await base()
      .where(
        and(
          eq(watchers.projectId, projectId),
          or(
            gt(contractEvents.blockTime, row.blockTime),
            and(eq(contractEvents.blockTime, row.blockTime), gt(contractEvents.id, row.id)),
          ),
        ),
      )
      .orderBy(asc(contractEvents.blockTime), asc(contractEvents.id))
      .limit(1);
    const next = await base()
      .where(
        and(
          eq(watchers.projectId, projectId),
          or(
            lt(contractEvents.blockTime, row.blockTime),
            and(eq(contractEvents.blockTime, row.blockTime), lt(contractEvents.id, row.id)),
          ),
        ),
      )
      .orderBy(desc(contractEvents.blockTime), desc(contractEvents.id))
      .limit(1);
    return { previousId: previous[0]?.id ?? null, nextId: next[0]?.id ?? null };
  }

  /** Caller holds the project lifecycle lock. Events and checkpoint share this transaction. */
  async commitInTx(
    tx: Tx,
    projectId: ProjectId,
    watcherId: WatcherId,
    previous: bigint | null,
    next: bigint,
    hash: BlockHash,
    events: readonly EventInsert[],
  ) {
    if (previous !== null && next <= previous) return false;
    const row = (
      await tx
        .select()
        .from(watchers)
        .where(and(eq(watchers.id, watcherId), eq(watchers.projectId, projectId)))
        .for("update")
    )[0];
    if (
      !row ||
      row.state === "paused" ||
      row.state === "error" ||
      row.lastIndexedBlock !== previous
    )
      return false;
    if (events.length)
      await tx
        .insert(contractEvents)
        .values([...events])
        .onConflictDoNothing();
    await tx
      .update(watchers)
      .set({
        lastIndexedBlock: next,
        lastIndexedBlockHash: hash,
        checkpointSavedAt: sql`now()`,
        updatedAt: sql`now()`,
      })
      .where(
        and(
          eq(watchers.id, watcherId),
          previous === null
            ? isNull(watchers.lastIndexedBlock)
            : eq(watchers.lastIndexedBlock, previous),
          or(
            isNull(watchers.lastIndexedBlock),
            gt(sql`${next}::bigint`, watchers.lastIndexedBlock),
          ),
        ),
      );
    return true;
  }
}
