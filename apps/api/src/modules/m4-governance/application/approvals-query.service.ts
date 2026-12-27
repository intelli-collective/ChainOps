import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  m1,
  m5,
  type ProjectId,
  type RunId,
  type UserId,
} from "@chainops/contracts";
import {
  ConsistencyError,
  PlatformError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import type {
  ApprovalItem,
  ApprovalReview,
  ApprovalsPage,
  ListApprovalsQuery,
} from "../http/approvals.schema.js";
import { GovernanceRepository, type GovernanceEvidence } from "../infra/governance.repository.js";
import { governanceView } from "./governance-view.js";

@Injectable()
export class ApprovalsQueryService {
  constructor(
    private readonly governance: GovernanceRepository,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.MEMBERS_DIRECTORY) private readonly members: m5.MembersDirectory,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly projects: m5.ProjectLifecycleService,
  ) {}

  async list(
    ctx: CallContext,
    projectId: ProjectId,
    query: ListApprovalsQuery,
  ): Promise<ApprovalsPage> {
    await this.assertVisible(ctx, projectId);
    try {
      return await this.page(ctx, projectId, query);
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
  }

  async review(ctx: CallContext, projectId: ProjectId, runId: RunId): Promise<ApprovalReview> {
    await this.assertVisible(ctx, projectId);
    const [rows, summaries, lifecycle] = await Promise.all([
      this.governance.findEntries(projectId, [runId]),
      this.runs.getRunSummaries(ctx, [runId]),
      this.projects.getLifecycle(ctx, projectId),
    ]);
    const run = summaries.get(runId);
    const [evidence] = rows;
    if (lifecycle === "deleted" || !run || run.projectId !== projectId || !evidence) {
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Approval not found.",
      });
    }
    if (rows.length !== 1) throw new ConsistencyError("more than one evidence row for this run");
    const { view, decisionRecord } = governanceView(run, evidence);
    const { policyDecision, policyVersion } = view;
    if (policyDecision === null || policyVersion === null) {
      throw new ConsistencyError("evidence row has no policy decision or version");
    }
    const permission = await this.permissions.can(
      ctx,
      "run.approve",
      { type: "run", id: runId, organizationId: ctx.organizationId, projectId },
      { runInitiatorUserId: run.triggeredByUserId },
    );
    const isOwnRun = ctx.actor.kind === "user" && ctx.actor.userId === run.triggeredByUserId;
    const restriction = view.closedByReevaluation
      ? "closed"
      : lifecycle === "archived"
        ? "archived"
        : !permission.allowed
          ? permission.reason === "SELF_APPROVAL_DISABLED"
            ? "self_approval_disabled"
            : "reviewer_required"
          : null;
    const users = await this.findUsers(ctx, [run.triggeredByUserId, view.decidedByUserId]);
    return {
      ...this.item(run, evidence, view, decisionRecord, users),
      policyDecision,
      policyVersion,
      canDecide: restriction === null && view.approvalSource !== "human",
      isOwnRun,
      restriction,
    };
  }

  private async assertVisible(ctx: CallContext, projectId: ProjectId) {
    // Currently @Requires is route metadata. C-001 enforces project.view before the query.
    const access = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    if (ctx.projectId !== projectId || !access.allowed) {
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Project not found.",
      });
    }
  }

  private async page(
    ctx: CallContext,
    projectId: ProjectId,
    { limit, filter, cursor, search, reviewer, decidedFrom, decidedThrough }: ListApprovalsQuery,
  ): Promise<ApprovalsPage> {
    const from = decidedFrom ? new Date(decidedFrom) : undefined;
    const until = decidedThrough ? new Date(decidedThrough) : undefined;
    if (until) until.setUTCDate(until.getUTCDate() + 1);

    // Bound each search request. The cursor lets the caller continue through
    // candidates even when this batch contains few or no matches.
    const scanLimit = search ? 150 : limit;
    const [rows, reviewerIds] = await Promise.all([
      this.governance.list(projectId, scanLimit + 1, filter, cursor as RunId | undefined, {
        reviewer,
        from,
        until,
      }),
      this.governance.listReviewers(projectId),
    ]);
    const page = rows.slice(0, scanLimit);
    const runs = await this.runs.getRunSummaries(
      ctx,
      page.map((row) => row.entry.runId),
    );
    const visible = page.map((row) => {
      const run = runs.get(row.entry.runId);
      if (!run || run.projectId !== projectId) {
        throw new ConsistencyError("a governance entry points at a run outside its project");
      }
      return { run, row, ...governanceView(run, row) };
    });
    const users = await this.findUsers(ctx, [
      ...reviewerIds,
      ...visible.flatMap(({ run, view }) => [run.triggeredByUserId, view.decidedByUserId]),
    ]);
    const needle = search?.toLowerCase();
    const runNumber = needle?.match(/^(?:run\s+#?|#)(\d+)$/)?.[1];
    const matches = visible
      .map(({ run, row, view, decisionRecord }) => this.item(run, row, view, decisionRecord, users))
      .filter((item) => {
        if (!needle) return true;
        if (runNumber) return String(item.runNumber) === runNumber;
        return [
          String(item.runNumber),
          item.commitSha,
          item.startedBy,
          item.source === "system" ? "System" : item.decidedBy,
        ].some((value) => value?.toLowerCase().includes(needle));
      });
    const items = matches.slice(0, limit);
    const nextCursor =
      matches.length > limit
        ? (items.at(-1)?.runId ?? null)
        : rows.length > scanLimit
          ? (page.at(-1)?.entry.runId ?? null)
          : null;
    const reviewers = reviewerIds
      .flatMap((id) => {
        const user = users.get(id);
        return user ? [{ id, name: user.displayName }] : [];
      })
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));

    return { items, nextCursor, reviewers };
  }

  private findUsers(ctx: CallContext, ids: readonly (UserId | null)[]) {
    const userIds = [...new Set(ids.filter((id) => id !== null))];
    return userIds.length === 0
      ? Promise.resolve(new Map<UserId, m5.UserSummary>())
      : this.members.getUserSummaries(ctx, userIds);
  }

  private item(
    run: m1.RunSummary,
    row: GovernanceEvidence,
    view: ReturnType<typeof governanceView>["view"],
    decisionRecord: GovernanceEvidence["human"],
    users: ReadonlyMap<UserId, m5.UserSummary>,
  ): ApprovalItem {
    return {
      runId: run.runId,
      runNumber: run.runNumber,
      branch: run.branch,
      commitSha: run.commitSha,
      startedBy:
        run.triggeredByUserId === null
          ? null
          : (users.get(run.triggeredByUserId)?.displayName ?? null),
      status: row.entry.approvalStatus,
      source: view.approvalSource,
      policyDecision: view.policyDecision,
      policyVersion: view.policyVersion,
      policyReasons: [...(row.reasons ?? [])],
      decidedBy:
        view.decidedByUserId === null
          ? null
          : (users.get(view.decidedByUserId)?.displayName ?? null),
      decidedAt: view.decidedAt,
      note: decisionRecord?.reason ?? decisionRecord?.note ?? null,
    };
  }
}
