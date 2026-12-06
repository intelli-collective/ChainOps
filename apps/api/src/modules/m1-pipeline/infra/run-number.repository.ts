import type { CallContext, ProjectId } from "@chainops/contracts";
import { desc, eq, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { pipelineRuns } from "./tables/pipeline-runs.table.js";

/**
 * LATER-M1-016. Use the default Read Committed isolation and insert the run before ending
 * this transaction. PostgreSQL releases the project lock on commit or rollback.
 */
export async function nextRunNumberInTx(
  tx: Tx,
  ctx: CallContext & { readonly projectId: ProjectId },
): Promise<number> {
  const lockKey = `chainops.pipeline.run-number:${ctx.projectId}`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);

  // This is a separate statement so a waiter reads the preceding transaction's committed run.
  const [latest] = await tx
    .select({ runNumber: pipelineRuns.runNumber })
    .from(pipelineRuns)
    .where(eq(pipelineRuns.projectId, ctx.projectId))
    .orderBy(desc(pipelineRuns.runNumber))
    .limit(1);
  return (latest?.runNumber ?? 0) + 1;
}
