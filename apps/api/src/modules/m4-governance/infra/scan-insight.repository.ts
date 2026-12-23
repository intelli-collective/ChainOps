// Read-only lookups behind the scans pages (#538): the run's current policy, its evaluation
// history, the previous comparable scan and the fingerprints to compare. M4 tables only.
import { Injectable } from "@nestjs/common";
import type {
  PolicyDecision,
  PolicyEvaluationId,
  ProjectId,
  RunId,
  ScanId,
} from "@chainops/contracts";
import { and, asc, desc, eq, inArray, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { PolicyRules } from "../domain/policy-rules.schema.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { findingObservations } from "./tables/finding-observations.table.js";
import { policyEvaluations } from "./tables/policy-evaluations.table.js";
import { policyVersions } from "./tables/policy-versions.table.js";
import { securityScans } from "./tables/security-scans.table.js";

export interface CurrentPolicy {
  readonly decision: PolicyDecision;
  readonly policyVersion: number;
  readonly evaluatedAt: Date;
}

export interface StoredEvaluation extends CurrentPolicy {
  readonly policyEvaluationId: PolicyEvaluationId;
  readonly reasons: readonly string[];
  readonly trigger: "stage" | "reevaluation";
  readonly supersedesEvaluationId: PolicyEvaluationId | null;
  readonly rules: PolicyRules;
  readonly requireHumanApproval: boolean;
}

export interface ObservationRef {
  readonly scanId: ScanId;
  readonly ordinal: number;
  readonly fingerprint: string;
  readonly fingerprintVersion: number;
}

@Injectable()
export class ScanInsightRepository {
  constructor(private readonly database: DatabaseService) {}

  /**
   * The current evaluation of each run: the newest one that no later evaluation supersedes
   * (ADR-022 rule 7.4). A run with none has not been evaluated.
   */
  async currentPolicies(
    projectId: ProjectId,
    runIds: readonly RunId[],
  ): Promise<Map<RunId, CurrentPolicy>> {
    if (runIds.length === 0) return new Map();
    const later = alias(policyEvaluations, "later_evaluation");
    const rows = await this.database.db
      .select({
        runId: policyEvaluations.runId,
        decision: policyEvaluations.decision,
        policyVersion: policyVersions.version,
        evaluatedAt: policyEvaluations.evaluatedAt,
      })
      .from(policyEvaluations)
      .innerJoin(policyVersions, eq(policyVersions.id, policyEvaluations.policyVersionId))
      .where(
        and(
          eq(policyEvaluations.projectId, projectId),
          inArray(policyEvaluations.runId, [...runIds]),
          notExists(
            this.database.db
              .select({ one: sql`1` })
              .from(later)
              .where(eq(later.supersedesEvaluationId, policyEvaluations.id)),
          ),
        ),
      )
      .orderBy(asc(policyEvaluations.evaluatedAt), asc(policyEvaluations.id));
    // Oldest first, so if a run ever has two unsuperseded rows the newest wins.
    return new Map(rows.map(({ runId, ...policy }) => [runId, policy]));
  }

  /** Every evaluation of a run, newest first. */
  evaluationsOfRun(projectId: ProjectId, runId: RunId): Promise<StoredEvaluation[]> {
    return this.database.db
      .select({
        policyEvaluationId: policyEvaluations.id,
        decision: policyEvaluations.decision,
        reasons: policyEvaluations.reasons,
        trigger: policyEvaluations.trigger,
        supersedesEvaluationId: policyEvaluations.supersedesEvaluationId,
        evaluatedAt: policyEvaluations.evaluatedAt,
        policyVersion: policyVersions.version,
        rules: policyVersions.rules,
        requireHumanApproval: policyVersions.requireHumanApproval,
      })
      .from(policyEvaluations)
      .innerJoin(policyVersions, eq(policyVersions.id, policyEvaluations.policyVersionId))
      .where(and(eq(policyEvaluations.projectId, projectId), eq(policyEvaluations.runId, runId)))
      .orderBy(desc(policyEvaluations.evaluatedAt), desc(policyEvaluations.id));
  }

  /**
   * For each scan, the previous succeeded scan of the same project and branch. Only a succeeded
   * scan can be a baseline: a failed one proves nothing about what was fixed.
   */
  async baselines(
    projectId: ProjectId,
    scanIds: readonly ScanId[],
  ): Promise<Map<ScanId, typeof securityScans.$inferSelect>> {
    if (scanIds.length === 0) return new Map();
    const ids = sql.join(
      scanIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const found = await this.database.db.execute<{ scan_id: ScanId; baseline_id: ScanId }>(sql`
      select s.id as scan_id, b.id as baseline_id
      from governance.security_scans s
      join lateral (
        select p.id from governance.security_scans p
        where p.project_id = s.project_id and p.branch = s.branch and p.status = 'succeeded'
          and (p.started_at, p.id) < (s.started_at, s.id)
        order by p.started_at desc, p.id desc
        limit 1
      ) b on true
      where s.project_id = ${projectId}::uuid and s.id in (${ids})
    `);
    if (found.rows.length === 0) return new Map();
    const baselineRows = await this.database.db
      .select()
      .from(securityScans)
      .where(
        and(
          eq(securityScans.projectId, projectId),
          inArray(securityScans.id, [...new Set(found.rows.map((row) => row.baseline_id))]),
        ),
      );
    const byId = new Map(baselineRows.map((row) => [row.id, row]));
    const result = new Map<ScanId, typeof securityScans.$inferSelect>();
    for (const row of found.rows) {
      const baseline = byId.get(row.baseline_id);
      if (baseline) result.set(row.scan_id, baseline);
    }
    return result;
  }

  async observationRefs(
    projectId: ProjectId,
    scanIds: readonly ScanId[],
  ): Promise<Map<ScanId, ObservationRef[]>> {
    const result = new Map<ScanId, ObservationRef[]>();
    if (scanIds.length === 0) return result;
    const rows = await this.database.db
      .select({
        scanId: findingObservations.scanId,
        ordinal: findingObservations.ordinal,
        fingerprint: findingObservations.fingerprint,
        fingerprintVersion: findingObservations.fingerprintVersion,
      })
      .from(findingObservations)
      .where(
        and(
          eq(findingObservations.projectId, projectId),
          inArray(findingObservations.scanId, [...scanIds]),
        ),
      );
    for (const row of rows) {
      const list = result.get(row.scanId) ?? [];
      list.push({ ...row, scanId: row.scanId });
      result.set(row.scanId, list);
    }
    return result;
  }

  /** The columns the comparison lists show, for one scan, in ordinal order. */
  observationsOf(projectId: ProjectId, scanId: ScanId) {
    return this.database.db
      .select({
        ordinal: findingObservations.ordinal,
        fingerprint: findingObservations.fingerprint,
        detector: findingObservations.detector,
        severity: findingObservations.severity,
        title: findingObservations.title,
        file: findingObservations.file,
        line: findingObservations.line,
        contract: findingObservations.contract,
      })
      .from(findingObservations)
      .where(
        and(eq(findingObservations.projectId, projectId), eq(findingObservations.scanId, scanId)),
      )
      .orderBy(findingObservations.ordinal);
  }
}
