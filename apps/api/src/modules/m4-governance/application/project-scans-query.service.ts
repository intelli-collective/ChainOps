// Project-level scan reads (#220): list, detail, findings by severity, one finding.
// M4-internal HTTP only; the C-016 facade is unchanged. Run numbers come from C-007, never M1 tables.
import { Inject, Injectable } from "@nestjs/common";
import { alias } from "drizzle-orm/pg-core";
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gt,
  ilike,
  inArray,
  like,
  lt,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { type CallContext, m1, m5, type ProjectId, type ScanId } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { compareScans, comparability } from "../domain/scan-comparison.js";
import { mainScans, trackFindings, type MainScan } from "../infra/finding-tracking.repository.js";
import { ScanInsightRepository } from "../infra/scan-insight.repository.js";
import { policyEvaluations } from "../infra/tables/policy-evaluations.table.js";
import { findingObservations } from "../infra/tables/finding-observations.table.js";
import { securityScans } from "../infra/tables/security-scans.table.js";
import type {
  ListProjectScansQuery,
  ListScanFindingsBySeverityQuery,
  ProjectScanItem,
  ProjectFindingsPage,
  ProjectScansPage,
  ScanFindingResponse,
} from "../http/project-scans.schema.js";
import { assertProjectVisible, scanNotFound } from "./project-visibility.js";

const HISTORY_LIMIT = 50;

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
    fingerprint: row.fingerprint,
  };
}

/** `%` and `_` in a search are literal characters, not wildcards. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

@Injectable()
export class ProjectScansQueryService {
  constructor(
    @Inject(m1.RUN_READ_SERVICE) readonly runs: m1.RunReadService,
    @Inject(m5.PERMISSION_SERVICE) readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) readonly projects: m5.ProjectLifecycleService,
    private readonly database: DatabaseService,
    private readonly insight: ScanInsightRepository,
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
    // The filters without the cursor: the page and the total count the same scans.
    const matching = and(
      eq(securityScans.projectId, projectId),
      query.status ? eq(securityScans.status, query.status) : undefined,
      this.policyFilter(query.policy),
      query.search
        ? or(
            ilike(securityScans.branch, `%${escapeLike(query.search)}%`),
            like(securityScans.commitSha, `${escapeLike(query.search.toLowerCase())}%`),
          )
        : undefined,
    );
    const [found, [counted]] = await this.query(() =>
      Promise.all([
        this.database.db
          .select({ scan: securityScans, startedAtText })
          .from(securityScans)
          .where(
            and(
              matching,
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
        this.database.db.select({ total: count() }).from(securityScans).where(matching),
      ]),
    );
    const rows = found.map((entry) => entry.scan);
    const page = rows.slice(0, query.limit);
    const items = await this.present(ctx, projectId, page);
    const last = found[page.length - 1];
    return {
      items,
      nextCursor:
        rows.length > query.limit && last ? `${last.startedAtText}|${last.scan.id}` : null,
      total: counted?.total ?? 0,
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
    const [item] = await this.present(ctx, projectId, [row]);
    if (!item) throw scanNotFound();
    return item;
  }

  /** Scan summaries by id, in this project only (the comparison needs the baseline's run number). */
  async summaries(
    ctx: CallContext,
    projectId: ProjectId,
    scanIds: readonly ScanId[],
  ): Promise<ProjectScanItem[]> {
    const rows = await this.query(() =>
      this.database.db
        .select()
        .from(securityScans)
        .where(
          and(eq(securityScans.projectId, projectId), inArray(securityScans.id, [...scanIds])),
        ),
    );
    return this.present(ctx, projectId, rows);
  }

  /** The observations of a succeeded scan in ordinal order; any other scan has none. */
  async findings(
    ctx: CallContext,
    projectId: ProjectId,
    scanId: ScanId,
    query: ListScanFindingsBySeverityQuery,
  ): Promise<ProjectFindingsPage> {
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
    const tracking = await this.tracking(ctx, projectId, row.fingerprint);
    return { scan, finding: toFinding(row), tracking };
  }

  /** The finding's state and history on `main`, or null when no `main` scan reported it. */
  private async tracking(
    ctx: CallContext,
    projectId: ProjectId,
    fingerprint: string,
  ): Promise<ScanFindingResponse["tracking"]> {
    const { scans, state } = await this.query(() =>
      this.database.withTransaction(async (tx) => {
        const scans = await mainScans(tx, projectId);
        const tracked = await trackFindings(tx, projectId, scans, fingerprint);
        return { scans, state: tracked.get(fingerprint) };
      }),
    );
    if (!state) return null;
    const scanAt = (index: number) => scans[index] as MainScan;
    const history = state.events.slice(-HISTORY_LIMIT).reverse();
    const shown = [
      state.firstSeen,
      state.lastSeen,
      ...(state.fixedIn === null ? [] : [state.fixedIn]),
      ...history.map((entry) => entry.scan),
    ];
    const summaries = await this.runs.getRunSummaries(ctx, [
      ...new Set(shown.map((index) => scanAt(index).runId)),
    ]);
    const ref = (index: number) => {
      const scan = scanAt(index);
      return {
        scanId: scan.id,
        runNumber: summaries.get(scan.runId)?.runNumber ?? null,
        commitSha: scan.commitSha,
        startedAt: scan.startedAt.toISOString(),
      };
    };
    return {
      presence: state.presence,
      firstSeen: ref(state.firstSeen),
      lastSeen: ref(state.lastSeen),
      fixedIn: state.fixedIn === null ? null : ref(state.fixedIn),
      history: history.map((entry) => ({ ...ref(entry.scan), event: entry.event })),
    };
  }

  /** The run's current policy decision as a filter; `not_evaluated` means no evaluation yet. */
  private policyFilter(policy: ListProjectScansQuery["policy"]) {
    if (!policy) return undefined;
    const later = alias(policyEvaluations, "later_evaluation");
    const evaluated = this.database.db
      .select({ one: sql`1` })
      .from(policyEvaluations)
      .where(eq(policyEvaluations.runId, securityScans.runId));
    if (policy === "not_evaluated") return notExists(evaluated);
    return exists(
      this.database.db
        .select({ one: sql`1` })
        .from(policyEvaluations)
        .where(
          and(
            eq(policyEvaluations.runId, securityScans.runId),
            eq(policyEvaluations.decision, policy),
            notExists(
              this.database.db
                .select({ one: sql`1` })
                .from(later)
                .where(eq(later.supersedesEvaluationId, policyEvaluations.id)),
            ),
          ),
        ),
    );
  }

  /** Distinct findings added, still present and fixed against each scan's baseline, or null. */
  private async changesFor(projectId: ProjectId, rows: ScanRow[]) {
    const succeeded = rows.filter((row) => row.status === "succeeded");
    const baselines = await this.insight.baselines(
      projectId,
      succeeded.map((row) => row.id),
    );
    const refs = await this.insight.observationRefs(projectId, [
      ...succeeded.filter((row) => baselines.has(row.id)).map((row) => row.id),
      ...[...baselines.values()].map((row) => row.id),
    ]);
    const changes = new Map<ScanId, ProjectScanItem["changes"]>();
    for (const row of succeeded) {
      const baseline = baselines.get(row.id);
      if (!baseline) continue;
      const now = refs.get(row.id) ?? [];
      const before = refs.get(baseline.id) ?? [];
      const verdict = comparability(
        {
          status: row.status,
          toolVersion: row.toolVersion,
          fingerprintVersions: now.map((ref) => ref.fingerprintVersion),
        },
        {
          status: baseline.status,
          toolVersion: baseline.toolVersion,
          fingerprintVersions: before.map((ref) => ref.fingerprintVersion),
        },
      );
      if (!verdict.comparable) continue;
      const result = compareScans(now, before);
      changes.set(row.id, {
        baselineScanId: baseline.id,
        added: result.added.length,
        persistent: result.persistent.length,
        fixed: result.fixed.length,
      });
    }
    return changes;
  }

  private async present(
    ctx: CallContext,
    projectId: ProjectId,
    rows: ScanRow[],
  ): Promise<ProjectScanItem[]> {
    if (rows.length === 0) return [];
    const [summaries, policies, changes] = await Promise.all([
      this.runs.getRunSummaries(
        ctx,
        rows.map((row) => row.runId),
      ),
      this.query(() =>
        this.insight.currentPolicies(
          projectId,
          rows.map((row) => row.runId),
        ),
      ),
      this.query(() => this.changesFor(projectId, rows)),
    ]);
    return rows.map((row) => {
      const policy = policies.get(row.runId);
      return {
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
        policy: policy
          ? {
              decision: policy.decision,
              policyVersion: policy.policyVersion,
              evaluatedAt: policy.evaluatedAt.toISOString(),
            }
          : null,
        changes: changes.get(row.id) ?? null,
      };
    });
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
