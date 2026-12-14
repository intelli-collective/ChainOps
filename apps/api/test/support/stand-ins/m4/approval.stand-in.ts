// Stand-in for M4's C-012 approval decision command (TST-10, TST-11; ADR-022 rule 4).
// In memory only: a test seeds the runs that have an approval entry. First valid decision wins.
// The stand-in records no audit event or notification; the real command does both.
// ASSUMPTION: the caller's permission answer is simulated with `deny` (the real service asks M5).
import type {
  CallContext,
  IsoUtcString,
  m4,
  PermissionDenyReason,
  RequestKey,
  Result,
  RunId,
  UserId,
} from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { m4Ids } from "./ids.js";

type ApprovalService = m4.ApprovalService;
type DecideRunInput = m4.DecideRunInput;
type ApprovalDecisionRecord = m4.ApprovalDecisionRecord;
type Replay = { input: DecideRunInput; record: ApprovalDecisionRecord };

/** A run with an approval entry, and why it may not be decided. */
export interface ApprovalEntrySeed {
  readonly runId: RunId;
  /** Policy decision `blocked` → M4_POLICY_BLOCKED. */
  readonly policyBlocked?: boolean;
  /** Run not on the release branch → M4_NOT_RELEASE_BRANCH. */
  readonly notReleaseBranch?: boolean;
}

export interface ApprovalServiceStandInOptions {
  readonly entries?: ReadonlyArray<ApprovalEntrySeed>;
  /** Deny every decision with this permission reason (M4_APPROVAL_NOT_ALLOWED). */
  readonly deny?: PermissionDenyReason;
  /** Mark decisions as self-approval (ADR-020 rule 3.4). Default: false. */
  readonly selfApproval?: boolean;
  /** `decidedAt` of every record (no clock in stand-ins). */
  readonly decidedAt?: IsoUtcString;
}

export class ApprovalServiceStandIn implements ApprovalService {
  private readonly entries: Map<RunId, ApprovalEntrySeed>;
  private readonly decisions = new Map<RunId, ApprovalDecisionRecord>();
  private readonly replays = new Map<UserId, Map<RequestKey, Replay>>();
  private readonly options: ApprovalServiceStandInOptions;

  constructor(options: ApprovalServiceStandInOptions = {}) {
    this.entries = new Map((options.entries ?? []).map((entry) => [entry.runId, entry]));
    this.options = options;
  }

  /** Test helper: the decision recorded for a run, if any. */
  decisionOf(runId: RunId): ApprovalDecisionRecord | undefined {
    return this.decisions.get(runId);
  }

  decideRun(
    ctx: CallContext,
    input: DecideRunInput,
  ): Promise<Result<ApprovalDecisionRecord, PermissionDenyReason>> {
    return Promise.resolve(this.decide(ctx, input));
  }

  private decide(
    ctx: CallContext,
    input: DecideRunInput,
  ): Result<ApprovalDecisionRecord, PermissionDenyReason> {
    const reviewerUserId = actorUserId(ctx);
    const requests = this.replays.get(reviewerUserId) ?? new Map<RequestKey, Replay>();
    const replay = requests.get(input.requestKey);
    if (replay) {
      if (
        replay.input.runId === input.runId &&
        replay.input.decision === input.decision &&
        replay.input.note === input.note &&
        replay.input.reason === input.reason
      ) {
        return ok(replay.record);
      }
      return fail(
        "invalidInput",
        "PLATFORM_IDEMPOTENCY_KEY_REUSED",
        "Idempotency-Key was used for a different request.",
      );
    }

    if (this.options.deny === "PROJECT_ARCHIVED") {
      return fail("conflict", "M5_PROJECT_ARCHIVED", "This project is archived.");
    }
    const entry = this.entries.get(input.runId);
    if (!entry) {
      return fail("ineligible", "M4_NO_APPROVAL_ENTRY", "This run has no approval entry.");
    }
    const current = this.decisions.get(input.runId);
    if (current) {
      return fail(
        "conflict",
        "M4_ALREADY_DECIDED",
        `This run was already ${current.approvalStatus}.`,
      );
    }
    if (entry.policyBlocked) {
      return fail("ineligible", "M4_POLICY_BLOCKED", "The release policy blocks this run.");
    }
    if (entry.notReleaseBranch) {
      return fail("ineligible", "M4_NOT_RELEASE_BRANCH", "Only release-branch runs are approved.");
    }
    if (this.options.deny) {
      return fail("denied", "M4_APPROVAL_NOT_ALLOWED", "You may not decide this run.", [
        { code: this.options.deny, message: "Permission refused by the stand-in." },
      ]);
    }
    if (input.decision === "reject" && !/[^\p{White_Space}]/u.test(input.reason?.trim() ?? "")) {
      return fail("invalidInput", "M4_REASON_REQUIRED", "A rejection needs a reason.");
    }

    const record: ApprovalDecisionRecord = {
      approvalRecordId: m4Ids.approvalRecord(this.decisions.size + 1),
      runId: input.runId,
      approvalStatus: input.decision === "approve" ? "approved" : "rejected",
      approvalSource: "human",
      reviewerUserId,
      isSelfApproval: this.options.selfApproval ?? false,
      policyVersionId: m4Ids.policyVersion(1),
      decidedAt: this.options.decidedAt ?? ("2026-12-05T10:00:00.000Z" as IsoUtcString),
    };
    this.decisions.set(input.runId, record);
    requests.set(input.requestKey, { input: { ...input }, record });
    this.replays.set(reviewerUserId, requests);
    return ok(record);
  }
}

function actorUserId(ctx: CallContext): UserId {
  if (ctx.actor.kind !== "user") throw new Error("decideRun needs a user actor (ADR-022 rule 4)");
  return ctx.actor.userId;
}
