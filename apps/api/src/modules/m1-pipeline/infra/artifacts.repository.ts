// Artifact rows (T-19). Immutable: this repository inserts and reads, it never updates or deletes.
// Every read is scoped by project ID in the WHERE clause (API-05, ADR-007 rule 4).
import type { ArtifactId, ProjectId, RunId } from "@chainops/contracts";
import { Injectable } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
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
