// Stand-in for M5's C-030 membership commands (TST-10, TST-11; ADR-027 rule 4, ADR-020 rule 3.5).
// In memory only. Project memberships live in the shared MembersDirectoryStandIn, so a consumer's
// directory reads see a removal at once. The stand-in does not call M3's member hook or record
// audit events; the real command does both in one transaction.
// ASSUMPTION: permission (`project.member.manage`, …) is checked by the caller's guard, not here.
import type { CallContext, m5, ProjectId, Result, UserId } from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { fx } from "../../fixtures/index.js";
import type { CommandCall } from "./project-lifecycle-commands.stand-in.js";
import { MembersDirectoryStandIn } from "./members-directory.stand-in.js";
import { ProjectLifecycleStandIn } from "./project-lifecycle.stand-in.js";

type MembershipCommands = m5.MembershipCommands;
type Method = keyof MembershipCommands;
type In<M extends Method> = Parameters<MembershipCommands[M]>[1];

export interface MembershipCommandsStandInOptions {
  /** Shared membership state. Default: the fixture users and ChainVault members. */
  readonly directory?: MembersDirectoryStandIn;
  /** Shared lifecycle state. Default: ChainVault active. */
  readonly lifecycle?: ProjectLifecycleStandIn;
  /** Run-approver lists per project. Default: ChainVault's fixture list. */
  readonly runApprovers?: ReadonlyArray<readonly [ProjectId, ReadonlyArray<UserId>]>;
  /** Fixed answers per method; they win over the built-in behaviour. */
  readonly results?: { readonly [M in Method]?: Result<void> };
}

export class MembershipCommandsStandIn implements MembershipCommands {
  readonly directory: MembersDirectoryStandIn;
  readonly lifecycle: ProjectLifecycleStandIn;
  readonly calls: CommandCall<Method>[] = [];
  private readonly approvers: Map<ProjectId, Set<UserId>>;
  private readonly selfApproval = new Map<ProjectId, boolean>();
  private readonly results: { [M in Method]?: Result<void> };

  constructor(options: MembershipCommandsStandInOptions = {}) {
    this.directory = options.directory ?? new MembersDirectoryStandIn();
    this.lifecycle = options.lifecycle ?? new ProjectLifecycleStandIn();
    this.approvers = new Map(
      (
        options.runApprovers ?? [
          [fx.project.chainVault.id, fx.project.chainVault.runApproverUserIds],
        ]
      ).map(([id, users]) => [id, new Set(users)]),
    );
    this.results = { ...options.results };
  }

  /** Test helper: fix the answer of one method. */
  respond(method: Method, result: Result<void>): this {
    this.results[method] = result;
    return this;
  }

  /** Test helper: the current run-approver list of a project. */
  runApproversOf(projectId: ProjectId): ReadonlyArray<UserId> {
    return [...(this.approvers.get(projectId) ?? [])];
  }

  /** Test helper: the self-approval setting last set for a project, if any. */
  selfApprovalOf(projectId: ProjectId): boolean | undefined {
    return this.selfApproval.get(projectId);
  }

  /** Removing a non-member is a no-op success (C-030, PROPOSED). */
  removeProjectMember(ctx: CallContext, input: In<"removeProjectMember">): Promise<Result<void>> {
    return this.answer("removeProjectMember", ctx, input, () => {
      const blocked = this.projectBlocked(input.projectId);
      if (blocked) return blocked;
      const role = this.directory.roleOf(input.projectId, input.userId);
      if (role === undefined) return ok(undefined);
      if (role === "pm" && this.isSolePm(input.projectId, input.userId)) return solePm();
      this.directory.removeMember(input.projectId, input.userId);
      this.approvers.get(input.projectId)?.delete(input.userId);
      return ok(undefined);
    });
  }

  /** ASSUMPTION: org-level commands only record the call; the stand-in keeps no org roles. */
  removeOrgMember(ctx: CallContext, input: In<"removeOrgMember">): Promise<Result<void>> {
    return this.answer("removeOrgMember", ctx, input, () => ok(undefined));
  }

  leaveOrganization(ctx: CallContext, input: In<"leaveOrganization">): Promise<Result<void>> {
    return this.answer("leaveOrganization", ctx, input, () => ok(undefined));
  }

  changeProjectRole(ctx: CallContext, input: In<"changeProjectRole">): Promise<Result<void>> {
    return this.answer("changeProjectRole", ctx, input, () => {
      const blocked = this.projectBlocked(input.projectId);
      if (blocked) return blocked;
      const role = this.directory.roleOf(input.projectId, input.userId);
      // ASSUMPTION: changing the role of a non-member is a no-op success, like removal.
      if (role === undefined || role === input.role) return ok(undefined);
      if (role === "pm" && this.isSolePm(input.projectId, input.userId)) return solePm();
      this.directory.setMember(input.projectId, input.userId, input.role);
      // Developer → PM: the list entry is removed as redundant (C-030).
      if (input.role === "pm") this.approvers.get(input.projectId)?.delete(input.userId);
      return ok(undefined);
    });
  }

  /** Listed users must be current project Developers (M5_APPROVER_NOT_DEVELOPER). */
  setRunApprovers(ctx: CallContext, input: In<"setRunApprovers">): Promise<Result<void>> {
    return this.answer("setRunApprovers", ctx, input, () => {
      const blocked = this.projectBlocked(input.projectId);
      if (blocked) return blocked;
      const notDeveloper = input.userIds.filter(
        (id) => this.directory.roleOf(input.projectId, id) !== "developer",
      );
      if (notDeveloper.length > 0) {
        return fail(
          "invalidInput",
          "M5_APPROVER_NOT_DEVELOPER",
          "Only project Developers can be run approvers.",
        );
      }
      this.approvers.set(input.projectId, new Set(input.userIds));
      return ok(undefined);
    });
  }

  setSelfApproval(ctx: CallContext, input: In<"setSelfApproval">): Promise<Result<void>> {
    return this.answer("setSelfApproval", ctx, input, () => {
      const blocked = this.projectBlocked(input.projectId);
      if (blocked) return blocked;
      this.selfApproval.set(input.projectId, input.allow);
      return ok(undefined);
    });
  }

  private answer<M extends Method>(
    method: M,
    ctx: CallContext,
    input: unknown,
    otherwise: () => Result<void>,
  ): Promise<Result<void>> {
    this.calls.push({ method, ctx, input });
    return Promise.resolve(this.results[method] ?? otherwise());
  }

  /** ASSUMPTION: every project-scoped change is refused on an archived or deleted project (C-030 lists M5_PROJECT_ARCHIVED). */
  private projectBlocked(projectId: ProjectId): Result<never> | undefined {
    switch (this.lifecycle.lifecycleOf(projectId)) {
      case "active":
        return undefined;
      case "archived":
        return fail("conflict", "M5_PROJECT_ARCHIVED", "This project is archived.");
      case "deleted":
        return fail("notFound", "M5_PROJECT_NOT_FOUND", "Project not found.");
    }
  }

  private isSolePm(projectId: ProjectId, userId: UserId): boolean {
    const pms = [...this.directory.membersOf(projectId)].filter(([, role]) => role === "pm");
    return pms.length === 1 && pms[0]?.[0] === userId;
  }
}

function solePm(): Result<never> {
  return fail("conflict", "M5_SOLE_PM", "A project needs at least one PM.");
}
