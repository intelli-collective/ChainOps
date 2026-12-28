// Policy stage reads and the insert-only evaluation record (Shared-Tables T-24, T-25).
import { Injectable } from "@nestjs/common";
import type {
  PolicyDecision,
  PolicyEvaluationId,
  PolicyVersionId,
  ProjectId,
  RunId,
  ScanId,
} from "@chainops/contracts";
import { and, desc, eq, type SQL } from "drizzle-orm";
import type { PolicyRules } from "../domain/policy-rules.schema.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { policyEvaluations } from "./tables/policy-evaluations.table.js";
import { policyVersions } from "./tables/policy-versions.table.js";
import { securityScans } from "./tables/security-scans.table.js";

export interface StoredStageEvaluation {
  readonly policyEvaluationId: PolicyEvaluationId;
  readonly scanId: ScanId | null;
  readonly decision: PolicyDecision;
  readonly reasons: readonly string[];
  readonly policyVersionId: PolicyVersionId;
  readonly policyVersion: number;
  readonly evaluatedAt: Date;
  readonly rules: PolicyRules;
  readonly requireHumanApproval: boolean;
}

@Injectable()
export class PolicyEvaluationRepository {
  constructor(private readonly database: DatabaseService) {}

  findStage(projectId: ProjectId, runId: RunId): Promise<StoredStageEvaluation | undefined> {
    return this.find(projectId, runId, eq(policyEvaluations.trigger, "stage"));
  }

  /** The newest evaluation of the run, whatever produced it (ADR-022 rule 7.4). */
  findLatest(projectId: ProjectId, runId: RunId): Promise<StoredStageEvaluation | undefined> {
    return this.find(projectId, runId);
  }

  private async find(projectId: ProjectId, runId: RunId, filter?: SQL) {
    const [row] = await this.database.db
      .select({
        policyEvaluationId: policyEvaluations.id,
        scanId: policyEvaluations.scanId,
        decision: policyEvaluations.decision,
        reasons: policyEvaluations.reasons,
        policyVersionId: policyVersions.id,
        policyVersion: policyVersions.version,
        evaluatedAt: policyEvaluations.evaluatedAt,
        rules: policyVersions.rules,
        requireHumanApproval: policyVersions.requireHumanApproval,
      })
      .from(policyEvaluations)
      .innerJoin(policyVersions, eq(policyVersions.id, policyEvaluations.policyVersionId))
      .where(
        and(eq(policyEvaluations.projectId, projectId), eq(policyEvaluations.runId, runId), filter),
      )
      .orderBy(desc(policyEvaluations.evaluatedAt), desc(policyEvaluations.id))
      .limit(1);
    return row;
  }

  async findScan(
    projectId: ProjectId,
    scanId: ScanId,
  ): Promise<typeof securityScans.$inferSelect | undefined> {
    const [row] = await this.database.db
      .select()
      .from(securityScans)
      .where(and(eq(securityScans.id, scanId), eq(securityScans.projectId, projectId)));
    return row;
  }

  async currentPolicy(
    projectId: ProjectId,
  ): Promise<typeof policyVersions.$inferSelect | undefined> {
    const [row] = await this.database.db
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.projectId, projectId))
      .orderBy(desc(policyVersions.version))
      .limit(1);
    return row;
  }

  async findStageScanInTx(
    tx: Tx,
    projectId: ProjectId,
    runId: RunId,
  ): Promise<typeof securityScans.$inferSelect | undefined> {
    const [scan] = await tx
      .select({ scan: securityScans })
      .from(policyEvaluations)
      .innerJoin(
        securityScans,
        and(
          eq(securityScans.id, policyEvaluations.scanId),
          eq(securityScans.projectId, policyEvaluations.projectId),
          eq(securityScans.runId, policyEvaluations.runId),
        ),
      )
      .where(
        and(
          eq(policyEvaluations.projectId, projectId),
          eq(policyEvaluations.runId, runId),
          eq(policyEvaluations.trigger, "stage"),
        ),
      );
    return scan?.scan;
  }

  async insertReevaluationInTx(
    tx: Tx,
    values: Omit<typeof policyEvaluations.$inferInsert, "trigger"> & {
      supersedesEvaluationId: PolicyEvaluationId;
    },
  ): Promise<PolicyEvaluationId | undefined> {
    const [saved] = await tx
      .insert(policyEvaluations)
      .values({ ...values, trigger: "reevaluation" })
      .returning({ id: policyEvaluations.id });
    return saved?.id;
  }

  /** A concurrent delivery may win the one-per-run index; the caller reads the winner back. */
  async insertStage(values: {
    readonly runId: RunId;
    readonly projectId: ProjectId;
    readonly policyVersionId: PolicyVersionId;
    readonly scanId: ScanId;
    readonly decision: PolicyDecision;
    readonly reasons: readonly string[];
  }): Promise<void> {
    await this.database.db
      .insert(policyEvaluations)
      .values({ ...values, trigger: "stage" })
      .onConflictDoNothing();
  }
}
