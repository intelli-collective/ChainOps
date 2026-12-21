// The run page's scan read (#207): project visibility and run ownership are checked before C-016.
import { Inject, Injectable } from "@nestjs/common";
import { and, asc, eq, gt } from "drizzle-orm";
import { type CallContext, m1, m4, m5, type ProjectId, type RunId } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import type { ListScanFindingsQuery, ScanFindingsPage } from "../http/run-scan.schema.js";
import { assertRunVisible } from "./run-visibility.js";
import { findingObservations } from "../infra/tables/finding-observations.table.js";

@Injectable()
export class RunScanQueryService {
  constructor(
    @Inject(m4.SCAN_READ_SERVICE) private readonly scans: m4.ScanReadService,
    @Inject(m1.RUN_READ_SERVICE) readonly runs: m1.RunReadService,
    @Inject(m5.PERMISSION_SERVICE) readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) readonly projects: m5.ProjectLifecycleService,
    private readonly database: DatabaseService,
  ) {}

  async get(
    ctx: CallContext,
    projectId: ProjectId,
    runId: RunId,
  ): Promise<{ scan: m4.ScanSummary | null }> {
    await assertRunVisible(this, ctx, projectId, runId);
    return { scan: await this.scans.getForRun(ctx, runId) };
  }

  /** The observations of a succeeded scan, in ordinal order. A run without a scan has none. */
  async findings(
    ctx: CallContext,
    projectId: ProjectId,
    runId: RunId,
    query: ListScanFindingsQuery,
  ): Promise<ScanFindingsPage> {
    await assertRunVisible(this, ctx, projectId, runId);
    const scan = await this.scans.getForRun(ctx, runId);
    if (scan?.status !== "succeeded") return { items: [], nextCursor: null };
    let rows: (typeof findingObservations.$inferSelect)[];
    try {
      rows = await this.database.db
        .select()
        .from(findingObservations)
        .where(
          and(
            eq(findingObservations.scanId, scan.scanId),
            eq(findingObservations.projectId, projectId),
            gt(findingObservations.ordinal, query.cursor ?? 0),
          ),
        )
        .orderBy(asc(findingObservations.ordinal))
        .limit(query.limit + 1);
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
    const page = rows.slice(0, query.limit);
    return {
      items: page.map((row) => ({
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
      })),
      nextCursor: rows.length > query.limit ? String(page.at(-1)?.ordinal) : null,
    };
  }
}
