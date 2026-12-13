// Artifact rows (T-19). Immutable: this repository inserts and reads, it never updates or deletes.
// Every read is scoped by project ID in the WHERE clause (API-05, ADR-007 rule 4).
import type { ArtifactId, ProjectId, RunId } from "@chainops/contracts";
import { Injectable } from "@nestjs/common";
import { and, eq, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { artifacts } from "./tables/artifacts.table.js";

export type ArtifactRow = typeof artifacts.$inferSelect;
export type NewArtifactRow = typeof artifacts.$inferInsert;

@Injectable()
export class ArtifactsRepository {
  /** All rows of one run in one statement: either every artifact is recorded or none is. */
  async insertManyInTx(tx: Tx, rows: ReadonlyArray<NewArtifactRow>): Promise<ArtifactRow[]> {
    if (rows.length === 0) return [];
    return tx
      .insert(artifacts)
      .values([...rows])
      .returning();
  }

  /**
   * Inserts the run's rows unless the run already has some. A per-run lock makes two simultaneous
   * ingests of the same run take turns: the second finds the first one's rows and reuses them.
   */
  async insertOnceInTx(
    tx: Tx,
    projectId: ProjectId,
    runId: RunId,
    rows: ReadonlyArray<NewArtifactRow>,
  ): Promise<{ readonly rows: ArtifactRow[]; readonly reused: boolean }> {
    const lockKey = `chainops.pipeline.artifacts:${runId}`;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);
    const existing = await this.listForRunInTx(tx, projectId, runId);
    if (existing.length > 0) return { rows: existing, reused: true };
    return { rows: await this.insertManyInTx(tx, rows), reused: false };
  }

  async findByIdInTx(
    tx: Tx,
    projectId: ProjectId,
    artifactId: ArtifactId,
  ): Promise<ArtifactRow | undefined> {
    const [row] = await tx
      .select()
      .from(artifacts)
      .where(and(eq(artifacts.projectId, projectId), eq(artifacts.id, artifactId)))
      .limit(1);
    return row;
  }

  async listForRunInTx(tx: Tx, projectId: ProjectId, runId: RunId): Promise<ArtifactRow[]> {
    return tx
      .select()
      .from(artifacts)
      .where(and(eq(artifacts.projectId, projectId), eq(artifacts.runId, runId)));
  }
}
