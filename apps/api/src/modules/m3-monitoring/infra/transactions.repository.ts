import { Injectable } from "@nestjs/common";
import type { ProjectId, RegistryEntryId } from "@chainops/contracts";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { contractTransactions } from "./tables/contract-transactions.table.js";
import { watchers } from "./tables/watchers.table.js";

export type ContractTransactionInsert = typeof contractTransactions.$inferInsert;
export type TransactionVolumeFilter = { projectId: ProjectId; registryEntryId: RegistryEntryId };

@Injectable()
export class TransactionsRepository {
  /** Re-scanning a range after a crash must not duplicate rows (mirrors events' dedup key). */
  async insertManyInTx(tx: Tx, rows: readonly ContractTransactionInsert[]): Promise<void> {
    if (!rows.length) return;
    await tx
      .insert(contractTransactions)
      .values([...rows])
      .onConflictDoNothing();
  }
  /** Failed direct transactions to the watcher's contract in [start, end). */
  async volumeInTx(
    tx: Tx,
    rule: TransactionVolumeFilter,
    start: Date,
    end: Date,
  ): Promise<{ count: bigint; last: Date | null }> {
    const [row] = await tx
      .select({
        count: sql<string>`count(*)::text`,
        last: sql<Date | string | null>`max(${contractTransactions.blockTime})`,
      })
      .from(contractTransactions)
      .innerJoin(watchers, eq(watchers.id, contractTransactions.watcherId))
      .where(
        and(
          eq(watchers.projectId, rule.projectId),
          eq(watchers.registryEntryId, rule.registryEntryId),
          eq(contractTransactions.status, "reverted"),
          eq(contractTransactions.isInvalidated, false),
          gte(contractTransactions.blockTime, start),
          lt(contractTransactions.blockTime, end),
        ),
      );
    return { count: BigInt(row?.count ?? "0"), last: row?.last ? new Date(row.last) : null };
  }
  /** Distinct UTC window starts that hold a failed transaction in [since, through). */
  async windowStartsInTx(
    tx: Tx,
    rule: TransactionVolumeFilter,
    windowMinutes: number,
    since: Date,
    through: Date,
  ): Promise<Date[]> {
    const seconds = windowMinutes * 60;
    const rows = await tx
      .selectDistinct({
        start: sql<string>`(floor(extract(epoch from ${contractTransactions.blockTime}) / ${seconds}) * ${seconds})::bigint::text`,
      })
      .from(contractTransactions)
      .innerJoin(watchers, eq(watchers.id, contractTransactions.watcherId))
      .where(
        and(
          eq(watchers.projectId, rule.projectId),
          eq(watchers.registryEntryId, rule.registryEntryId),
          eq(contractTransactions.status, "reverted"),
          eq(contractTransactions.isInvalidated, false),
          gte(contractTransactions.blockTime, since),
          lt(contractTransactions.blockTime, through),
        ),
      );
    return rows
      .map((row) => new Date(Number(row.start) * 1000))
      .sort((a, b) => a.getTime() - b.getTime());
  }
}
