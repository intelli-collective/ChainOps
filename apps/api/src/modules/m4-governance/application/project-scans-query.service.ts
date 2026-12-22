// Project-level scan reads (#220): list, detail, findings by severity, one finding.
// M4-internal HTTP only; the C-016 facade is unchanged. Run numbers come from C-007, never M1 tables.
import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, gt, lt, or, sql } from "drizzle-orm";
import { type CallContext, m1, m5, type ProjectId, type ScanId } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { findingObservations } from "../infra/tables/finding-observations.table.js";
import { securityScans } from "../infra/tables/security-scans.table.js";
import type {
  ListProjectScansQuery,
  ListScanFindingsBySeverityQuery,
  ProjectScanItem,
  ProjectScansPage,
  ScanFindingResponse,
} from "../http/project-scans.schema.js";
import type { ScanFindingsPage } from "../http/run-scan.schema.js";
import { assertProjectVisible, scanNotFound } from "./project-visibility.js";

type ScanRow = typeof securityScans.$inferSelect;
type ObservationRow = typeof findingObservations.$inferSelect;

function toFinding(row: ObservationRow) {
  return {
    ordinal: row.ordinal,
    detector: row.detector,
    severity: row.severity,
    confidence: row.confidence,
    title: row.title,
    description: row.description,
    file: row.file,
    line: row.line,
    contract: row.contract,
    functionSignature: row.functionSignature,
    origin: row.origin,
  };
}

@Injectable()
export class ProjectScansQueryService {
  constructor(
    @Inject(m1.RUN_READ_SERVICE) readonly runs: m1.RunReadService,
    @Inject(m5.PERMISSION_SERVICE) readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) readonly projects: m5.ProjectLifecycleService,
    private readonly database: DatabaseService,
  ) {}

  async list(
    ctx: CallContext,
    projectId: ProjectId,
    query: ListProjectScansQuery,
  ): Promise<ProjectScansPage> {
    await assertProjectVisible(this, ctx, projectId);
    const after = parseCursor(query.cursor);
    // The cursor carries `started_at` as Postgres text (microseconds). A JS Date keeps only
    // milliseconds and would skip rows that share a millisecond with the boundary row.
    const startedAtText = sql<string>`${securityScans.startedAt}::text`;
    const found = await this.query(() =>
      this.database.db
        .select({ scan: securityScans, startedAtText })
        .from(securityScans)
        .where(
          and(
            eq(securityScans.projectId, projectId),
            query.status ? eq(securityScans.status, query.status) : undefined,
            after
              ? or(
                  sql`${securityScans.startedAt} < ${after.startedAt}::timestamptz`,
                  and(
                    sql`${securityScans.startedAt} = ${after.startedAt}::timestamptz`,
                    lt(securityScans.id, after.id as ScanId),
                  ),
                )
              : undefined,
          ),
        )
        .orderBy(desc(securityScans.startedAt), desc(securityScans.id))
        .limit(query.limit + 1),
    );
    const rows = found.map((entry) => entry.scan);
    const page = rows.slice(0, query.limit);
    const items = await this.withRunNumbers(ctx, page);
    const last = found[page.length - 1];
    return {
      items,
      nextCursor:
        rows.length > query.limit && last ? `${last.startedAtText}|${last.scan.id}` : null,
    };
  }

  async get(ctx: CallContext, projectId: ProjectId, scanId: ScanId): Promise<ProjectScanItem> {
    await assertProjectVisible(this, ctx, projectId);
    const [row] = await this.query(() =>
      this.database.db
        .select()
        .from(securityScans)
        .where(and(eq(securityScans.id, scanId), eq(securityScans.projectId, projectId))),
    );
    if (!row) throw scanNotFound();
    const [item] = await this.withRunNumbers(ctx, [row]);
    if (!item) throw scanNotFound();
    return item;
  }

  /** The observations of a succeeded scan in ordinal order; any other scan has none. */
  async findings(
    ctx: CallContext,
    projectId: ProjectId,
    scanId: ScanId,
    query: ListScanFindingsBySeverityQuery,
  ): Promise<ScanFindingsPage> {
    const scan = await this.get(ctx, projectId, scanId);
    if (scan.status !== "succeeded") return { items: [], nextCursor: null };
    const rows = await this.query(() =>
      this.database.db
        .select()
        .from(findingObservations)
        .where(
          and(
            eq(findingObservations.scanId, scanId),
            eq(findingObservations.projectId, projectId),
            query.severity ? eq(findingObservations.severity, query.severity) : undefined,
            gt(findingObservations.ordinal, query.cursor ?? 0),
          ),
        )
        .orderBy(asc(findingObservations.ordinal))
        .limit(query.limit + 1),
    );
    const page = rows.slice(0, query.limit);
    return {
      items: page.map(toFinding),
      nextCursor: rows.length > query.limit ? String(page.at(-1)?.ordinal) : null,
    };
  }

  async finding(
    ctx: CallContext,
    projectId: ProjectId,
    scanId: ScanId,
    ordinal: number,
  ): Promise<ScanFindingResponse> {
    const scan = await this.get(ctx, projectId, scanId);
    // Ordinals are Postgres integers: anything outside the range cannot exist, so it is not found.
    if (ordinal < 1 || ordinal > 2_147_483_647) throw scanNotFound("Finding not found.");
    const [row] = await this.query(() =>
      this.database.db
        .select()
        .from(findingObservations)
        .where(
          and(
            eq(findingObservations.scanId, scanId),
            eq(findingObservations.projectId, projectId),
            eq(findingObservations.ordinal, ordinal),
          ),
        ),
    );
    if (!row) throw scanNotFound("Finding not found.");
    return { scan, finding: toFinding(row) };
  }

  private async withRunNumbers(ctx: CallContext, rows: ScanRow[]): Promise<ProjectScanItem[]> {
    if (rows.length === 0) return [];
    const summaries = await this.runs.getRunSummaries(
      ctx,
      rows.map((row) => row.runId),
    );
    return rows.map((row) => ({
      scanId: row.id,
      runId: row.runId,
      status: row.status,
      failureReason: row.failureReason,
      findingCounts: row.findingCounts,
      slitherVersion: row.toolVersion,
      finishedAt: row.finishedAt?.toISOString() ?? null,
      // ASSUMPTION: a scan's run is readable in its own project; if C-007 does not return it, the number is null.
      runNumber: summaries.get(row.runId)?.runNumber ?? null,
      branch: row.branch,
      commitSha: row.commitSha,
      startedAt: row.startedAt.toISOString(),
    }));
  }

  private async query<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
  }
}

function parseCursor(cursor: string | undefined): { startedAt: string; id: string } | undefined {
  if (!cursor) return undefined;
  // Shape is checked by the route schema; this only splits it.
  const [startedAt, id] = cursor.split("|");
  if (!startedAt || !id) throw scanNotFound("Scan not found.");
  return { startedAt, id };
}
