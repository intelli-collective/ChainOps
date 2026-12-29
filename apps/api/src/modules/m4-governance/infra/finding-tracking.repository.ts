// T-23 and finding history (#222). Both are derived from the succeeded `main` scans and their
// observations, ordered by run id (UUIDv7, so run creation order). A scan that finishes late, a
// redelivery or scans stored before #222 therefore need no special case.
import type { ProjectId, RunId, ScanId } from "@chainops/contracts";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { trackFinding, type TrackedFinding } from "../domain/finding-presence.js";
import { findingObservations } from "./tables/finding-observations.table.js";
import { findings } from "./tables/findings.table.js";
import { securityScans } from "./tables/security-scans.table.js";

const UPSERT_CHUNK = 500;

export interface MainScan {
  readonly id: ScanId;
  readonly runId: RunId;
  readonly commitSha: string;
  readonly startedAt: Date;
}

/** Succeeded `main` scans of a project, oldest run first. */
export function mainScans(tx: Tx, projectId: ProjectId): Promise<MainScan[]> {
  return tx
    .select({
      id: securityScans.id,
      runId: securityScans.runId,
      commitSha: securityScans.commitSha,
      startedAt: securityScans.startedAt,
    })
    .from(securityScans)
    .where(
      and(
        eq(securityScans.projectId, projectId),
        eq(securityScans.branch, "main"),
        eq(securityScans.status, "succeeded"),
      ),
    )
    .orderBy(asc(securityScans.runId));
}

/** The presence of every fingerprint, or of one, across the given scans. */
export async function trackFindings(
  tx: Tx,
  projectId: ProjectId,
  scans: readonly MainScan[],
  fingerprint?: string,
): Promise<Map<string, TrackedFinding>> {
  const tracked = new Map<string, TrackedFinding>();
  if (scans.length === 0) return tracked;
  const rows = await tx
    .select({
      fingerprint: findingObservations.fingerprint,
      scanIds: sql<ScanId[]>`array_agg(distinct ${findingObservations.scanId})::text[]`,
    })
    .from(findingObservations)
    .where(
      and(
        eq(findingObservations.projectId, projectId),
        inArray(
          findingObservations.scanId,
          scans.map((scan) => scan.id),
        ),
        fingerprint === undefined ? undefined : eq(findingObservations.fingerprint, fingerprint),
      ),
    )
    .groupBy(findingObservations.fingerprint);
  for (const row of rows) {
    const present = new Set(row.scanIds);
    const result = trackFinding(scans.map((scan) => present.has(scan.id)));
    if (result) tracked.set(row.fingerprint, result);
  }
  return tracked;
}

/** The first observation (by ordinal) of each fingerprint in the given scans, newest run wins. */
function latestObservations(tx: Tx, projectId: ProjectId, scanIds: readonly ScanId[]) {
  return tx
    .selectDistinctOn([findingObservations.fingerprint], {
      fingerprint: findingObservations.fingerprint,
      detector: findingObservations.detector,
      severity: findingObservations.severity,
      confidence: findingObservations.confidence,
      title: findingObservations.title,
      file: findingObservations.file,
      line: findingObservations.line,
      contract: findingObservations.contract,
    })
    .from(findingObservations)
    .innerJoin(securityScans, eq(securityScans.id, findingObservations.scanId))
    .where(
      and(
        eq(findingObservations.projectId, projectId),
        inArray(findingObservations.scanId, [...scanIds]),
      ),
    )
    .orderBy(
      findingObservations.fingerprint,
      sql`${securityScans.runId} desc`,
      asc(findingObservations.ordinal),
    );
}

/**
 * Brings `governance.findings` in line with the project's `main` scans, in the caller's
 * transaction. Acknowledgement is kept unless the finding is fixed (ADR-027 rule 1.4).
 */
export async function reconcileFindingsInTx(tx: Tx, projectId: ProjectId): Promise<void> {
  // Two scans of one project may finish together; the second must see the first one's rows.
  const lockKey = `chainops.m4.findings:${projectId}`;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);
  const scans = await mainScans(tx, projectId);
  const tracked = await trackFindings(tx, projectId, scans);
  if (tracked.size === 0) return;
  const latest = await latestObservations(
    tx,
    projectId,
    scans.map((scan) => scan.id),
  );
  const runAt = (index: number) => (scans[index] as MainScan).runId;

  const rows = latest.flatMap(({ fingerprint, ...metadata }) => {
    const state = tracked.get(fingerprint);
    if (!state) return [];
    return [
      {
        ...metadata,
        projectId,
        identityHash: fingerprint,
        presence: state.presence,
        firstSeenRunId: runAt(state.firstSeen),
        lastSeenRunId: runAt(state.lastSeen),
        fixedInRunId: state.fixedIn === null ? null : runAt(state.fixedIn),
      },
    ];
  });

  const excluded = (column: string) => sql.raw(`excluded.${column}`);
  const unlessFixed = (column: string) =>
    sql.raw(`case when excluded.presence = 'fixed' then null else findings.${column} end`);
  for (let start = 0; start < rows.length; start += UPSERT_CHUNK) {
    await tx
      .insert(findings)
      .values(rows.slice(start, start + UPSERT_CHUNK))
      .onConflictDoUpdate({
        target: [findings.projectId, findings.identityHash],
        // first_seen_run_id is immutable evidence (migration 0022).
        set: {
          detector: excluded("detector"),
          severity: excluded("severity"),
          confidence: excluded("confidence"),
          title: excluded("title"),
          file: excluded("file"),
          line: excluded("line"),
          contract: excluded("contract"),
          presence: excluded("presence"),
          lastSeenRunId: excluded("last_seen_run_id"),
          fixedInRunId: excluded("fixed_in_run_id"),
          acknowledgedAt: unlessFixed("acknowledged_at"),
          acknowledgedByUserId: unlessFixed("acknowledged_by_user_id"),
          acknowledgementNote: unlessFixed("acknowledgement_note"),
          updatedAt: sql`now()`,
        },
        setWhere: sql`(findings.presence, findings.last_seen_run_id, findings.fixed_in_run_id, findings.severity, findings.line)
          is distinct from (excluded.presence, excluded.last_seen_run_id, excluded.fixed_in_run_id, excluded.severity, excluded.line)`,
      });
  }
}
