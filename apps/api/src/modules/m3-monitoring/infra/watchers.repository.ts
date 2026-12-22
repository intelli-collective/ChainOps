import { Injectable } from "@nestjs/common";
import type {
  ArtifactId,
  OrganizationId,
  ProjectId,
  RegistryEntryId,
  UserId,
  WatcherId,
  WatcherState,
  StopWatcherPayload,
} from "@chainops/contracts";
import { and, asc, eq, gt, inArray, isNull, ne, sql, getTableColumns } from "drizzle-orm";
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
  /**
   * Same lock as `lockInTx`, but sees a removed row too (LATER-M3-020): Remove must stay
   * idempotent on a watcher it already hid, not 404 the way every other read does.
   */
  async lockAnyInTx(tx: Tx, projectId: ProjectId, id: WatcherId): Promise<WatcherRow | null> {
    const locked = await tx
      .select({ id: watchers.id })
      .from(watchers)
      .where(and(eq(watchers.projectId, projectId), eq(watchers.id, id)))
      .for("update");
    if (!locked.length) return null;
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
  /**
   * ADR-023 r2: Paused → Starting; never for "Local network reset" (r3.4).
   * Also clears a removal (LATER-M3-020): adding the contract back resumes the same row.
   */
  async resumeInTx(tx: Tx, projectId: ProjectId, id: WatcherId) {
    return (
      (
        await tx
          .update(watchers)
          .set({
            state: "starting",
            pauseReason: null,
            lastErrorCode: null,
            removedAt: null,
            removedByUserId: null,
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
  /** LATER-M3-020: stop (reuse the pause CAS) and hide; the row and its evidence are kept (DB-24). */
  async removeInTx(tx: Tx, projectId: ProjectId, id: WatcherId, userId: UserId) {
    return (
      (
        await tx
          .update(watchers)
          .set({ removedAt: sql`now()`, removedByUserId: userId, updatedAt: sql`now()` })
          .where(
            and(eq(watchers.projectId, projectId), eq(watchers.id, id), isNull(watchers.removedAt)),
          )
          .returning({ id: watchers.id })
      ).length === 1
    );
  }
  /** Hides a removed watcher (LATER-M3-020): gone from reads, kept on disk (DB-24). */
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
          .where(
            and(eq(watchers.projectId, projectId), eq(watchers.id, id), isNull(watchers.removedAt)),
          )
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
      .where(
        and(
          eq(watchers.projectId, projectId),
          isNull(watchers.removedAt),
          after ? gt(watchers.id, after) : undefined,
        ),
      )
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
  /** M3-private recovery context for one watcher (artifact reference for the ABI Source tab). */
  async contextInTx(
    tx: Tx,
    watcherId: WatcherId,
  ): Promise<{ readonly artifactId: ArtifactId; readonly organizationId: OrganizationId } | null> {
    return (
      (
        await tx
          .select({
            artifactId: watcherContexts.artifactId,
            organizationId: watcherContexts.organizationId,
          })
          .from(watcherContexts)
          .where(eq(watcherContexts.watcherId, watcherId))
          .limit(1)
      )[0] ?? null
    );
  }
  /** ADR-023 r4.2: confirmations may only rise. Poll interval has no such floor. CAS on revisionToken. */
  async updateSettingsInTx(
    tx: Tx,
    row: WatcherRow,
    confirmations: number,
    pollIntervalMs: number,
  ): Promise<WatcherRow | null> {
    if (!row.revisionToken) return null;
    const updated = (
      await tx
        .update(watchers)
        .set({ confirmations, pollIntervalMs, updatedAt: sql`now()` })
        .where(
          and(
            eq(watchers.id, row.id),
            eq(watchers.projectId, row.projectId),
            sql`${watchers.updatedAt}::text = ${row.revisionToken}`,
          ),
        )
        .returning()
    )[0];
    return updated ?? null;
  }
  /** Toggles one subscription. Returns null when the subscription or watcher is not found. */
  async setSubscriptionInTx(
    tx: Tx,
    watcherId: WatcherId,
    signature: string,
    enabled: boolean,
  ): Promise<SubscriptionView | null> {
    const updated = (
      await tx
        .update(watcherSubscriptions)
        .set({ enabled, updatedAt: sql`now()` })
        .where(
          and(
            eq(watcherSubscriptions.watcherId, watcherId),
            eq(watcherSubscriptions.eventSignature, signature),
          ),
        )
        .returning({
          signature: watcherSubscriptions.eventSignature,
          enabled: watcherSubscriptions.enabled,
        })
    )[0];
    return updated ?? null;
  }
  /** Adds a new subscription, always enabled. `onConflictDoNothing` makes a retried request safe. */
  async addSubscriptionInTx(
    tx: Tx,
    watcherId: WatcherId,
    signature: string,
  ): Promise<{ readonly added: boolean }> {
    const inserted = await tx
      .insert(watcherSubscriptions)
      .values({ watcherId, eventSignature: signature })
      .onConflictDoNothing({
        target: [watcherSubscriptions.watcherId, watcherSubscriptions.eventSignature],
      })
      .returning({ id: watcherSubscriptions.id });
    return { added: inserted.length === 1 };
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
