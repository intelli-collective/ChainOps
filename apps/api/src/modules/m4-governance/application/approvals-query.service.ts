import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  m1,
  m5,
  type ProjectId,
  type RunId,
  type UserId,
} from "@chainops/contracts";
import { PlatformError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import type { ApprovalsPage, ListApprovalsQuery } from "../http/approvals.schema.js";
import { GovernanceRepository } from "../infra/governance.repository.js";
import { governanceView } from "./governance-view.js";

@Injectable()
export class ApprovalsQueryService {
  constructor(
    private readonly governance: GovernanceRepository,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.MEMBERS_DIRECTORY) private readonly members: m5.MembersDirectory,
  ) {}

  async list(
    ctx: CallContext,
    projectId: ProjectId,
    query: ListApprovalsQuery,
  ): Promise<ApprovalsPage> {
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
    try {
      return await this.page(ctx, projectId, query);
    } catch (error) {
      if (error instanceof PlatformError) throw error;
      throw new UnavailableError("database", { cause: error });
    }
  }

  private async page(
    ctx: CallContext,
    projectId: ProjectId,
    { limit, filter, cursor }: ListApprovalsQuery,
  ): Promise<ApprovalsPage> {
    const rows = await this.governance.list(
      projectId,
      limit + 1,
      filter,
      cursor as RunId | undefined,
    );
    const page = rows.slice(0, limit);
    if (page.length === 0) return { items: [], nextCursor: null };
    const runs = await this.runs.getRunSummaries(
      ctx,
      page.map((row) => row.entry.runId),
    );
    const visible = page.map((row) => {
      const run = runs.get(row.entry.runId);
      if (!run || run.projectId !== projectId) throw new UnavailableError("database");
      return { run, row, ...governanceView(run, row) };
    });
    const userIds = visible.flatMap(({ run, view }) =>
      [run.triggeredByUserId, view.decidedByUserId].filter((id) => id !== null),
    );
    const users: ReadonlyMap<UserId, m5.UserSummary> =
      userIds.length === 0 ? new Map() : await this.members.getUserSummaries(ctx, userIds);

    return {
      items: visible.map(({ run, row, view, decisionRecord }) => ({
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
      })),
      nextCursor: rows.length > limit ? (page.at(-1)?.entry.runId ?? null) : null,
    };
  }
}
