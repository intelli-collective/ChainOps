import { Injectable } from "@nestjs/common";
import type {
  OrganizationId,
  ProjectId,
  RegistryEntryId,
  WatcherId,
  WatcherState,
  StopWatcherPayload,
} from "@chainops/contracts";
import { and, asc, eq, gt, inArray, ne, sql, getTableColumns } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { watchers } from "./tables/watchers.table.js";
import { watcherContexts } from "./tables/watcher-contexts.table.js";
import { watcherSubscriptions } from "./tables/watcher-subscriptions.table.js";
import type { SubscriptionView } from "../application/watcher-view.js";

export type WatcherRow = typeof watchers.$inferSelect & {
  readonly contractName?: string | null;
  readonly eventCount?: number;
  readonly revisionToken?: string;
};
export type WatcherInsert = typeof watchers.$inferInsert;
export type WatcherContext = typeof watcherContexts.$inferSelect;
export interface RecoverableWatcher {
  readonly watcher: WatcherRow;
  readonly context: WatcherContext;
}

@Injectable()
export class WatchersRepository {
  async pauseInTx(tx: Tx, payload: StopWatcherPayload) {
    await tx
      .update(watchers)
      .set({
        state: "paused",
        pauseReason: sql`case when ${watchers.pauseReason} = 'local_network_reset' then ${watchers.pauseReason} when ${payload.reason} = 'user' and ${watchers.pauseReason} = 'superseded' then ${watchers.pauseReason} else ${payload.reason} end`,
        stateChangedAt: sql`now()`,
        updatedAt: sql`now()`,
      })
      .where(
        and(
          eq(watchers.projectId, payload.projectId),
          inArray(
            watchers.id,
            tx
              .select({ id: watcherContexts.watcherId })
              .from(watcherContexts)
              .where(eq(watcherContexts.organizationId, payload.orgId)),
          ),
          payload.watcherId ? eq(watchers.id, payload.watcherId) : undefined,
          payload.registryEntryId
            ? eq(watchers.registryEntryId, payload.registryEntryId)
            : undefined,
        ),
      );
  }
  /** Row lock for user commands, so a pause and a resume of one watcher run one after another. */
  async lockInTx(tx: Tx, projectId: ProjectId, id: WatcherId): Promise<WatcherRow | null> {
    const locked = await tx
      .select({ id: watchers.id })
      .from(watchers)
      .where(and(eq(watchers.projectId, projectId), eq(watchers.id, id)))
      .for("update");
    return locked.length ? this.findInTx(tx, projectId, id) : null;
  }
  /** ADR-023 r2: Paused → Starting; never for "Local network reset" (r3.4). */
  async resumeInTx(tx: Tx, projectId: ProjectId, id: WatcherId) {
    return (
      (
        await tx
          .update(watchers)
          .set({
            state: "starting",
            pauseReason: null,
            lastErrorCode: null,
            stateChangedAt: sql`now()`,
            updatedAt: sql`now()`,
          })
          .where(
            and(
              eq(watchers.projectId, projectId),
              eq(watchers.id, id),
              eq(watchers.state, "paused"),
              sql`${watchers.pauseReason} is distinct from 'local_network_reset'`,
            ),
          )
          .returning({ id: watchers.id })
      ).length === 1
    );
  }
  async findInTx(tx: Tx, projectId: ProjectId, id: WatcherId): Promise<WatcherRow | null> {
    return (
      (
        await tx
          .select({
            ...getTableColumns(watchers),
            contractName: watcherContexts.contractName,
            revisionToken: sql<string>`${watchers.updatedAt}::text`,
          })
          .from(watchers)
          .leftJoin(watcherContexts, eq(watchers.id, watcherContexts.watcherId))
          .where(and(eq(watchers.projectId, projectId), eq(watchers.id, id)))
          .limit(1)
      )[0] ?? null
    );
  }
  async forRegistryInTx(
    tx: Tx,
    projectId: ProjectId,
    ids: readonly RegistryEntryId[],
  ): Promise<WatcherRow[]> {
    if (!ids.length) return [];
    return tx
      .select()
      .from(watchers)
      .where(and(eq(watchers.projectId, projectId), inArray(watchers.registryEntryId, [...ids])));
  }
  async listInTx(
    tx: Tx,
    projectId: ProjectId,
    limit: number,
    after: WatcherId | null,
  ): Promise<WatcherRow[]> {
    return tx
      .select({
        ...getTableColumns(watchers),
        contractName: watcherContexts.contractName,
        revisionToken: sql<string>`${watchers.updatedAt}::text`,
        eventCount: sql<number>`(select count(*)::integer from ${watcherSubscriptions} where ${watcherSubscriptions.watcherId} = ${watchers.id} and ${watcherSubscriptions.enabled} = true)`,
      })
      .from(watchers)
      .leftJoin(watcherContexts, eq(watchers.id, watcherContexts.watcherId))
      .where(and(eq(watchers.projectId, projectId), after ? gt(watchers.id, after) : undefined))
      .orderBy(asc(watchers.id))
      .limit(limit);
  }
  async subscriptionsInTx(tx: Tx, watcherId: WatcherId): Promise<SubscriptionView[]> {
    return tx
      .select({
        signature: watcherSubscriptions.eventSignature,
        enabled: watcherSubscriptions.enabled,
      })
      .from(watcherSubscriptions)
      .where(eq(watcherSubscriptions.watcherId, watcherId))
      .orderBy(asc(watcherSubscriptions.eventSignature));
  }
  async createInTx(
    tx: Tx,
    input: WatcherInsert,
    context: Omit<WatcherContext, "watcherId">,
    signatures: readonly string[],
  ): Promise<WatcherRow | null> {
    const inserted = await tx
      .insert(watchers)
      .values(input)
      .onConflictDoNothing({ target: watchers.registryEntryId })
      .returning();
    const row = inserted[0];
    if (!row) return null;
    await tx.insert(watcherContexts).values({ ...context, watcherId: row.id });
    if (signatures.length)
      await tx
        .insert(watcherSubscriptions)
        .values(signatures.map((eventSignature) => ({ watcherId: row.id, eventSignature })));
    return row;
  }
  async recoverableInTx(tx: Tx, orgId?: OrganizationId): Promise<RecoverableWatcher[]> {
    return tx
      .select({ watcher: watchers, context: watcherContexts })
      .from(watchers)
      .innerJoin(watcherContexts, eq(watcherContexts.watcherId, watchers.id))
      .where(
        and(
          ne(watchers.state, "paused"),
          ne(watchers.state, "error"),
          orgId ? eq(watcherContexts.organizationId, orgId) : undefined,
        ),
      );
  }
  async stateInTx(tx: Tx, row: WatcherRow, state: WatcherState, lastErrorCode: string | null) {
    // Preserve PostgreSQL's submillisecond precision; a JS Date alone is not a safe CAS token.
    if (!row.revisionToken) return false;
    return (
      (
        await tx
          .update(watchers)
          .set({
            state,
            pauseReason: state === "paused" ? "project_archived" : null,
            lastErrorCode,
            stateChangedAt: sql`now()`,
            updatedAt: sql`now()`,
          })
          .where(
            and(
              eq(watchers.id, row.id),
              eq(watchers.projectId, row.projectId),
              eq(watchers.state, row.state),
              sql`${watchers.updatedAt}::text = ${row.revisionToken}`,
            ),
          )
          .returning()
      ).length === 1
    );
  }
}
