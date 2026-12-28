import { Injectable } from "@nestjs/common";
import type {
  ApprovalFilter,
  ApprovalRecordId,
  PolicyDecision,
  PolicyEvaluationId,
  PolicyEvaluationTrigger,
  PolicyVersionId,
  ProjectId,
  RunId,
  UserId,
} from "@chainops/contracts";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lt } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { ConsistencyError } from "../../../platform/errors/platform.error.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { policyEvaluations as evaluations } from "./tables/policy-evaluations.table.js";
import { policyVersions as versions } from "./tables/policy-versions.table.js";
import { runApprovals } from "./tables/run-approvals.table.js";
import { runGovernance } from "./tables/run-governance.table.js";

const systemDecision = alias(runApprovals, "system_decision");
const humanDecision = alias(runApprovals, "human_decision");

const projection = {
  entry: runGovernance,
  decision: evaluations.decision,
  trigger: evaluations.trigger,
  reasons: evaluations.reasons,
  versionId: versions.id,
  version: versions.version,
  requireHumanApproval: versions.requireHumanApproval,
  system: systemDecision,
  human: humanDecision,
};

function forFilter(filter?: ApprovalFilter) {
  switch (filter) {
    case "pending":
      return eq(runGovernance.approvalStatus, "pending_approval");
    case "approved":
      return and(
        eq(runGovernance.approvalStatus, "approved"),
        eq(runGovernance.approvalSource, "human"),
      );
    case "auto_approved_local_only":
      return and(
        eq(runGovernance.approvalStatus, "approved"),
        eq(runGovernance.approvalSource, "system"),
      );
    case "rejected":
      return eq(runGovernance.approvalStatus, "rejected");
  }
}

function openPending(projectId: ProjectId) {
  return and(
    eq(runGovernance.projectId, projectId),
    eq(runGovernance.approvalStatus, "pending_approval"),
    isNull(runGovernance.closedByReevaluationAt),
  );
}

interface BoundPolicy {
  readonly runId: RunId;
  readonly decision: PolicyDecision;
  readonly reasons: readonly string[];
  readonly versionId: PolicyVersionId;
  readonly version: number;
  readonly requireHumanApproval: boolean;
}

export interface GovernanceEvidence {
  readonly entry: typeof runGovernance.$inferSelect;
  readonly decision: PolicyDecision | null;
  readonly trigger: PolicyEvaluationTrigger | null;
  readonly reasons: readonly string[] | null;
  readonly versionId: PolicyVersionId | null;
  readonly version: number | null;
  readonly requireHumanApproval: boolean | null;
  readonly system: typeof runApprovals.$inferSelect | null;
  readonly human: typeof runApprovals.$inferSelect | null;
}

@Injectable()
export class GovernanceRepository {
  constructor(private readonly database: DatabaseService) {}

  async lockEntryInTx(tx: Tx, projectId: ProjectId, runId: RunId) {
    const [locked] = await tx
      .select({ rowVersion: runGovernance.rowVersion })
      .from(runGovernance)
      .where(and(eq(runGovernance.projectId, projectId), eq(runGovernance.runId, runId)))
      .for("update");
    return locked;
  }

  async findOpenPendingRunIds(projectId: ProjectId): Promise<RunId[]> {
    const rows = await this.database.db
      .select({ runId: runGovernance.runId })
      .from(runGovernance)
      .where(openPending(projectId))
      .orderBy(asc(runGovernance.runId));
    return rows.map(({ runId }) => runId);
  }

  async lockOpenPendingInTx(
    tx: Tx,
    projectId: ProjectId,
  ): Promise<(typeof runGovernance.$inferSelect)[]> {
    return tx
      .select()
      .from(runGovernance)
      .where(openPending(projectId))
      .orderBy(asc(runGovernance.runId))
      .for("update");
  }

  async applyReevaluationInTx(
    tx: Tx,
    entry: typeof runGovernance.$inferSelect,
    evaluationId: PolicyEvaluationId,
    blocked: boolean,
  ): Promise<void> {
    const now = new Date();
    const [updated] = await tx
      .update(runGovernance)
      .set({
        currentPolicyEvaluationId: evaluationId,
        closedByEvaluationId: blocked ? evaluationId : null,
        closedByReevaluationAt: blocked ? now : null,
        rowVersion: entry.rowVersion + 1,
        updatedAt: now,
      })
      .where(
        and(
          eq(runGovernance.projectId, entry.projectId),
          eq(runGovernance.runId, entry.runId),
          eq(runGovernance.rowVersion, entry.rowVersion),
          eq(runGovernance.approvalStatus, "pending_approval"),
          isNull(runGovernance.closedByReevaluationAt),
        ),
      )
      .returning({ runId: runGovernance.runId });
    if (!updated) throw new ConsistencyError("reevaluation missed its locked pending entry");
  }

  async appendHumanDecisionInTx(
    tx: Tx,
    rowVersion: number,
    decision: Omit<typeof runApprovals.$inferInsert, "source"> & {
      reviewerUserId: NonNullable<typeof runApprovals.$inferInsert.reviewerUserId>;
      createdAt: Date;
    },
  ): Promise<ApprovalRecordId> {
    const [record] = await tx
      .insert(runApprovals)
      .values({ ...decision, source: "human" })
      .returning({ id: runApprovals.id });
    const [updated] = await tx
      .update(runGovernance)
      .set({
        approvalStatus: decision.decision,
        approvalSource: "human",
        decidedAt: decision.createdAt,
        updatedAt: decision.createdAt,
        rowVersion: rowVersion + 1,
      })
      .where(
        and(
          eq(runGovernance.projectId, decision.projectId),
          eq(runGovernance.runId, decision.runId),
          eq(runGovernance.rowVersion, rowVersion),
          isNull(runGovernance.closedByReevaluationAt),
        ),
      )
      .returning({ runId: runGovernance.runId });
    if (!record || !updated) {
      throw new ConsistencyError("the CAS update missed a row its caller already locked");
    }
    return record.id;
  }

  async findEntryInTx(tx: Tx, projectId: ProjectId, runId: RunId): Promise<GovernanceEvidence[]> {
    return this.entries(tx).where(
      and(eq(runGovernance.projectId, projectId), eq(runGovernance.runId, runId)),
    );
  }

  async findEntries(
    projectId: ProjectId,
    runIds: ReadonlyArray<RunId>,
  ): Promise<GovernanceEvidence[]> {
    if (runIds.length === 0) return Promise.resolve([]);
    return this.entries(this.database.db).where(
      and(eq(runGovernance.projectId, projectId), inArray(runGovernance.runId, runIds)),
    );
  }

  async list(
    projectId: ProjectId,
    limit: number,
    filter?: ApprovalFilter,
    before?: RunId,
    options: { reviewer?: string; from?: Date; until?: Date } = {},
  ): Promise<GovernanceEvidence[]> {
    return this.entries(this.database.db)
      .where(
        and(
          eq(runGovernance.projectId, projectId),
          isNull(runGovernance.closedByReevaluationAt),
          forFilter(filter),
          options.reviewer === "system"
            ? eq(runGovernance.approvalSource, "system")
            : options.reviewer
              ? and(
                  eq(runGovernance.approvalSource, "human"),
                  eq(humanDecision.reviewerUserId, options.reviewer as UserId),
                )
              : undefined,
          options.from ? gte(runGovernance.decidedAt, options.from) : undefined,
          options.until ? lt(runGovernance.decidedAt, options.until) : undefined,
          before === undefined ? undefined : lt(runGovernance.runId, before),
        ),
      )
      .orderBy(desc(runGovernance.runId))
      .limit(limit);
  }

  async listReviewers(projectId: ProjectId): Promise<UserId[]> {
    const rows = await this.database.db
      .selectDistinct({ id: runApprovals.reviewerUserId })
      .from(runApprovals)
      .where(and(eq(runApprovals.projectId, projectId), isNotNull(runApprovals.reviewerUserId)));
    return rows.flatMap(({ id }) => (id === null ? [] : [id]));
  }

  async stageEvidence(
    db: Tx | DatabaseService["db"],
    projectId: ProjectId,
    runIds: ReadonlyArray<RunId>,
    evaluationId?: PolicyEvaluationId,
  ): Promise<BoundPolicy[]> {
    return db
      .select({
        runId: evaluations.runId,
        decision: evaluations.decision,
        reasons: evaluations.reasons,
        versionId: versions.id,
        version: versions.version,
        requireHumanApproval: versions.requireHumanApproval,
      })
      .from(evaluations)
      .innerJoin(
        versions,
        and(
          eq(versions.projectId, evaluations.projectId),
          eq(versions.id, evaluations.policyVersionId),
        ),
      )
      .where(
        and(
          eq(evaluations.projectId, projectId),
          inArray(evaluations.runId, runIds),
          eq(evaluations.trigger, "stage"),
          evaluationId === undefined ? undefined : eq(evaluations.id, evaluationId),
        ),
      );
  }

  readStageEvidence(projectId: ProjectId, ids: ReadonlyArray<RunId>): Promise<BoundPolicy[]> {
    return ids.length === 0
      ? Promise.resolve([])
      : this.stageEvidence(this.database.db, projectId, ids);
  }

  private entries(db: Tx | DatabaseService["db"]) {
    return db
      .select(projection)
      .from(runGovernance)
      .leftJoin(
        evaluations,
        and(
          eq(evaluations.projectId, runGovernance.projectId),
          eq(evaluations.runId, runGovernance.runId),
          eq(evaluations.id, runGovernance.currentPolicyEvaluationId),
        ),
      )
      .leftJoin(
        versions,
        and(
          eq(versions.projectId, evaluations.projectId),
          eq(versions.id, evaluations.policyVersionId),
        ),
      )
      .leftJoin(
        systemDecision,
        and(
          eq(systemDecision.projectId, runGovernance.projectId),
          eq(systemDecision.runId, runGovernance.runId),
          eq(systemDecision.source, "system"),
        ),
      )
      .leftJoin(
        humanDecision,
        and(
          eq(humanDecision.projectId, runGovernance.projectId),
          eq(humanDecision.runId, runGovernance.runId),
          eq(humanDecision.source, "human"),
        ),
      );
  }
}
