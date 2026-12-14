// Artifact rows (T-19). Immutable: this repository inserts and reads, it never updates or deletes.
// Every read is scoped by project ID in the WHERE clause (API-05, ADR-007 rule 4).
import type { ArtifactId, ArtifactKind, ProjectId, RunId } from "@chainops/contracts";
import { Injectable } from "@nestjs/common";
import { and, asc, count, desc, eq, gt, inArray, lt, or, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { artifacts } from "./tables/artifacts.table.js";
import { pipelineRuns } from "./tables/pipeline-runs.table.js";

export type ArtifactRow = typeof artifacts.$inferSelect;
export type NewArtifactRow = typeof artifacts.$inferInsert;

/** The parts of an artifact's run that the artifact screens show. */
const runColumns = {
  runNumber: pipelineRuns.runNumber,
  branch: pipelineRuns.branch,
  commitSha: pipelineRuns.commitSha,
  status: pipelineRuns.status,
  outcome: pipelineRuns.outcome,
};
const sameRun = and(
  eq(pipelineRuns.id, artifacts.runId),
  eq(pipelineRuns.projectId, artifacts.projectId),
);

export type ArtifactRunRow = Pick<typeof pipelineRuns.$inferSelect, keyof typeof runColumns>;
export type ArtifactWithRun = { readonly artifact: ArtifactRow; readonly run: ArtifactRunRow };

/** The list order: newest run first, then source file and contract name. */
export type ArtifactPosition = {
  readonly runNumber: number;
  readonly sourceFile: string;
  readonly contractName: string;
};
export type ProjectArtifactsFilter = {
  readonly limit: number;
  readonly after: ArtifactPosition | null;
  readonly kind?: ArtifactKind | undefined;
  readonly runNumber?: number | undefined;
  /** Plain text, matched as a substring; LIKE wildcards in it have no meaning. */
  readonly search?: string | undefined;
};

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

  async findWithRunInTx(
    tx: Tx,
    projectId: ProjectId,
    artifactId: ArtifactId,
  ): Promise<ArtifactWithRun | undefined> {
    const [row] = await tx
      .select({ artifact: artifacts, run: runColumns })
      .from(artifacts)
      .innerJoin(pipelineRuns, sameRun)
      .where(and(eq(artifacts.projectId, projectId), eq(artifacts.id, artifactId)))
      .limit(1);
    return row;
  }

  listForProjectInTx(
    tx: Tx,
    projectId: ProjectId,
    filter: ProjectArtifactsFilter,
  ): Promise<ArtifactWithRun[]> {
    const { after, search } = filter;
    const pattern = search === undefined ? "" : `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    return tx
      .select({ artifact: artifacts, run: runColumns })
      .from(artifacts)
      .innerJoin(pipelineRuns, sameRun)
      .where(
        and(
          eq(artifacts.projectId, projectId),
          filter.kind === undefined ? undefined : eq(artifacts.kind, filter.kind),
          filter.runNumber === undefined ? undefined : eq(pipelineRuns.runNumber, filter.runNumber),
          search === undefined
            ? undefined
            : or(
                sql`${artifacts.contractName} || '.json' ilike ${pattern}`,
                sql`${artifacts.sourceFile} ilike ${pattern}`,
                sql`${pipelineRuns.commitSha} ilike ${pattern}`,
              ),
          after === null
            ? undefined
            : or(
                lt(pipelineRuns.runNumber, after.runNumber),
                and(
                  eq(pipelineRuns.runNumber, after.runNumber),
                  or(
                    gt(artifacts.sourceFile, after.sourceFile),
                    and(
                      eq(artifacts.sourceFile, after.sourceFile),
                      gt(artifacts.contractName, after.contractName),
                    ),
                  ),
                ),
              ),
        ),
      )
      .orderBy(desc(pipelineRuns.runNumber), asc(artifacts.sourceFile), asc(artifacts.contractName))
      .limit(filter.limit);
  }

  /** How many artifacts the project has of each Kind. */
  countByKindInTx(tx: Tx, projectId: ProjectId): Promise<{ kind: ArtifactKind; total: number }[]> {
    return tx
      .select({ kind: artifacts.kind, total: count() })
      .from(artifacts)
      .where(eq(artifacts.projectId, projectId))
      .groupBy(artifacts.kind);
  }

  /** How many artifacts each of these runs stored, whatever the list is filtered to. */
  countByRunInTx(
    tx: Tx,
    projectId: ProjectId,
    runIds: ReadonlyArray<RunId>,
  ): Promise<{ runId: RunId; total: number }[]> {
    if (runIds.length === 0) return Promise.resolve([]);
    return tx
      .select({ runId: artifacts.runId, total: count() })
      .from(artifacts)
      .where(and(eq(artifacts.projectId, projectId), inArray(artifacts.runId, [...runIds])))
      .groupBy(artifacts.runId);
  }

  /** Numbers of the runs that stored artifacts, newest first (the run filter's choices). */
  async runNumbersInTx(tx: Tx, projectId: ProjectId, limit: number): Promise<number[]> {
    const rows = await tx
      .selectDistinct({ runNumber: pipelineRuns.runNumber })
      .from(artifacts)
      .innerJoin(pipelineRuns, sameRun)
      .where(eq(artifacts.projectId, projectId))
      .orderBy(desc(pipelineRuns.runNumber))
      .limit(limit);
    return rows.map((row) => row.runNumber);
  }

  async listForRunInTx(tx: Tx, projectId: ProjectId, runId: RunId): Promise<ArtifactRow[]> {
    return tx
      .select()
      .from(artifacts)
      .where(and(eq(artifacts.projectId, projectId), eq(artifacts.runId, runId)));
  }
}
