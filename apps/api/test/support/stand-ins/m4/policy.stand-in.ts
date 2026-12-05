// Stand-in for M4's C-014 policy save and C-015 default policy (TST-10, TST-11; ADR-022 rules 5, 7).
// In memory only: one current policy version per project. The stand-in does not evaluate runs;
// a test says which pending runs a save reevaluates and which of them become blocked.
// ASSUMPTION: permission and policy-field validation (M4_POLICY_INVALID) are the real service's job.
import type {
  CallContext,
  m4,
  PermissionDenyReason,
  PolicyVersionId,
  ProjectId,
  Result,
  RunId,
  Tx,
} from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { m4Ids } from "./ids.js";

type PolicyService = m4.PolicyService;
type PolicySaveInput = m4.PolicySaveInput;
type PolicySaveResult = m4.PolicySaveResult;
type ReleasePolicyDraft = m4.ReleasePolicyDraft;

/** Policy v1 (ADR-022 rule 5.3): block High, review Medium, require human approval. */
export const defaultReleasePolicy: ReleasePolicyDraft = {
  blockOnSeverities: ["high"],
  reviewOnSeverities: ["medium"],
  requireHumanApproval: true,
  extraRules: [],
};

export interface StoredPolicy {
  readonly policyVersionId: PolicyVersionId;
  readonly policyVersion: number;
  readonly policy: ReleasePolicyDraft;
}

export interface PolicyServiceStandInOptions {
  /** Pending runs a save with `reevaluatePending` reevaluates. Default: none. */
  readonly pendingRunIds?: ReadonlyArray<RunId>;
  /** Of those, the runs the new policy blocks. Default: none. */
  readonly newlyBlockedRunIds?: ReadonlyArray<RunId>;
}

export class PolicyServiceStandIn implements PolicyService {
  private readonly current = new Map<ProjectId, StoredPolicy>();
  private versionsIssued = 0;
  private readonly pending: ReadonlyArray<RunId>;
  private readonly newlyBlocked: ReadonlyArray<RunId>;

  constructor(options: PolicyServiceStandInOptions = {}) {
    this.pending = options.pendingRunIds ?? [];
    this.newlyBlocked = options.newlyBlockedRunIds ?? [];
  }

  /** Test helper: the current policy of a project, if any. */
  currentOf(projectId: ProjectId): StoredPolicy | undefined {
    return this.current.get(projectId);
  }

  /** Idempotent per project: a project keeps its first default policy. */
  createDefaultInTx(
    _tx: Tx,
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly policyVersionId: PolicyVersionId }> {
    const existing = this.current.get(projectId);
    if (existing) return Promise.resolve({ policyVersionId: existing.policyVersionId });
    const stored = this.store(projectId, 1, defaultReleasePolicy);
    return Promise.resolve({ policyVersionId: stored.policyVersionId });
  }

  save(
    _ctx: CallContext,
    input: PolicySaveInput,
  ): Promise<Result<PolicySaveResult, PermissionDenyReason>> {
    const existing = this.current.get(input.projectId);
    if (!existing) {
      return Promise.resolve(fail("notFound", "PLATFORM_NOT_FOUND", "Project has no policy."));
    }
    if (existing.policyVersionId !== input.basePolicyVersionId) {
      return Promise.resolve(
        fail(
          "staleContext",
          "M4_POLICY_VERSION_CONFLICT",
          "The policy changed since you opened it.",
        ),
      );
    }
    const stored = this.store(input.projectId, existing.policyVersion + 1, input.policy);
    const reevaluated = input.reevaluatePending ? this.pending : [];
    return Promise.resolve(
      ok({
        policyVersionId: stored.policyVersionId,
        policyVersion: stored.policyVersion,
        reevaluatedRunIds: reevaluated,
        newlyBlockedRunIds: reevaluated.filter((runId) => this.newlyBlocked.includes(runId)),
      }),
    );
  }

  private store(projectId: ProjectId, version: number, policy: ReleasePolicyDraft): StoredPolicy {
    this.versionsIssued += 1;
    const stored = {
      policyVersionId: m4Ids.policyVersion(this.versionsIssued),
      policyVersion: version,
      policy,
    };
    this.current.set(projectId, stored);
    return stored;
  }
}
