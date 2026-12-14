import { Injectable } from "@nestjs/common";
import type {
  ApprovalFilter,
  PolicyDecision,
  PolicyEvaluationId,
  PolicyEvaluationTrigger,
  PolicyVersionId,
  ProjectId,
  RunId,
} from "@chainops/contracts";
import { and, desc, eq, inArray, isNull, lt } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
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
  ): Promise<GovernanceEvidence[]> {
    return this.entries(this.database.db)
      .where(
        and(
          eq(runGovernance.projectId, projectId),
          isNull(runGovernance.closedByReevaluationAt),
          forFilter(filter),
          before === undefined ? undefined : lt(runGovernance.runId, before),
        ),
      )
      .orderBy(desc(runGovernance.runId))
      .limit(limit);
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
