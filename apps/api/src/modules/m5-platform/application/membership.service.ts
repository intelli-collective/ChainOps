// C-030 membership commands: change a role, remove a member, leave (#150, ADR-027 rule 4,
// BR-024). Each is one transaction: the membership, the run-approver list, M3's alert recipients
// and the audit events commit together. Access ends on the next request, because `can()` and the
// call context read memberships live (ADR-020 rule 1.5).
import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  m3,
  m5,
  type OrgRole,
  type ProjectId,
  type ProjectRole,
  type Result,
  type UserId,
} from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { ForbiddenError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { DENY_REASON_ERROR_CODES } from "../domain/permissions.policy.js";
import { MembersRepository } from "../infra/members.repository.js";
import { type LockedProject, MembershipRepository } from "../infra/membership.repository.js";

/** Error-Codes.md `PLATFORM_NOT_FOUND`: never says which of "missing" or "not yours". */
const NOT_FOUND_MESSAGE = "Not found, or you don't have access.";
const ARCHIVED_MESSAGE = "This project is archived and read-only. Restore it to make changes.";
const OWNER_MESSAGE = "The Owner's role changes only when ownership is transferred.";

/** An organization role that a role change may set; ownership moves only by transfer (C-029). */
export type AssignableOrgRole = Exclude<OrgRole, "owner">;

@Injectable()
export class MembershipService implements Pick<
  m5.MembershipCommands,
  "removeProjectMember" | "removeOrgMember" | "leaveOrganization" | "changeProjectRole"
> {
  constructor(
    private readonly database: DatabaseService,
    private readonly memberships: MembershipRepository,
    private readonly members: MembersRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m3.MONITORING_MEMBER_HOOKS) private readonly monitoring: m3.MonitoringMemberHooks,
  ) {}

  /**
   * Member or Admin (`org.manage`; the Owner is protected). Setting the role the person already
   * has succeeds and writes no audit event. ASSUMPTION: C-030 has no command for the
   * organization role, so this stays an M5 service method and is not part of the facade.
   */
  async changeOrgRole(
    ctx: CallContext,
    input: { readonly userId: UserId; readonly role: AssignableOrgRole },
  ): Promise<Result<void>> {
    await this.authorize(ctx, "org.manage", undefined, input.userId);
    const { organizationId } = ctx;
    return this.database.withTransaction(async (tx): Promise<Result<void>> => {
      await this.holdActorInTx(tx, ctx, input.userId);
      await this.authorize(ctx, "org.manage", undefined, input.userId);
      const current = await this.memberships.lockOrgMemberInTx(tx, organizationId, input.userId);
      if (current === undefined) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
      // Checked again on the locked row: the person may have become the Owner meanwhile.
      if (current === "owner") return fail("denied", "M5_FORBIDDEN", OWNER_MESSAGE);
      if (current === input.role) return ok(undefined);
      await this.memberships.setOrgRoleInTx(tx, organizationId, input.userId, input.role);
      await this.audit.recordInTx(tx, ctx, {
        action: "m5.member.role_changed",
        resource: { type: "member", id: input.userId },
        organizationId,
        details: {
          targetUserId: input.userId,
          scope: "organization",
          from: current,
          to: input.role,
        },
        detailsSchemaVersion: 1,
      });
      return ok(undefined);
    });
  }

  /** Ends the membership and every project membership in the organization (ADR-027 r4.3). */
  async removeOrgMember(
    ctx: CallContext,
    input: { readonly organizationId: CallContext["organizationId"]; readonly userId: UserId },
  ): Promise<Result<void>> {
    // The scope comes from `ctx` (ADR-020 rule 7): another organization's ID is "not found".
    if (input.organizationId !== ctx.organizationId) {
      return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    }
    await this.authorize(ctx, "org.member.remove", undefined, input.userId);
    return this.database.withTransaction(async (tx) => {
      await this.holdActorInTx(tx, ctx, input.userId);
      await this.authorize(ctx, "org.member.remove", undefined, input.userId);
      const ended = await this.endOrgMembershipInTx(tx, ctx, input.userId);
      // Removing a non-member is a no-op success (C-030).
      if (!ended.ok || ended.value === undefined) return ended.ok ? ok(undefined) : ended;
      await this.audit.recordInTx(tx, ctx, {
        action: "m5.member.removed",
        resource: { type: "member", id: input.userId },
        organizationId: ctx.organizationId,
        details: {
          targetUserId: input.userId,
          scope: "organization",
          projectIds: ended.value,
        },
        detailsSchemaVersion: 1,
      });
      return ok(undefined);
    });
  }

  /** The caller leaves. The Owner must transfer ownership first (`org.leave`, BR-024). */
  async leaveOrganization(
    ctx: CallContext,
    input: { readonly organizationId: CallContext["organizationId"] },
  ): Promise<Result<void>> {
    if (ctx.actor.kind !== "user") throw new ForbiddenError("SYSTEM_ACTION_NOT_ALLOWED");
    const { userId } = ctx.actor;
    if (input.organizationId !== ctx.organizationId) {
      return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    }
    await this.authorize(ctx, "org.leave");
    return this.database.withTransaction(async (tx) => {
      const ended = await this.endOrgMembershipInTx(tx, ctx, userId);
      if (!ended.ok || ended.value === undefined) return ended.ok ? ok(undefined) : ended;
      await this.audit.recordInTx(tx, ctx, {
        action: "m5.member.left",
        resource: { type: "member", id: userId },
        organizationId: ctx.organizationId,
        details: { userId, projectIds: ended.value },
        detailsSchemaVersion: 1,
      });
      return ok(undefined);
    });
  }

  async removeProjectMember(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly userId: UserId },
  ): Promise<Result<void>> {
    const scoped: CallContext = { ...ctx, projectId: input.projectId };
    await this.authorize(scoped, "project.member.manage", input.projectId, input.userId);
    return this.database.withTransaction(async (tx): Promise<Result<void>> => {
      await this.holdActorInTx(tx, scoped);
      const found = await this.lockProjectMemberInTx(tx, scoped, input.projectId, input.userId);
      if (!found.ok) return found;
      await this.authorize(scoped, "project.member.manage", input.projectId, input.userId);
      // Removing a non-member is a no-op success (C-030).
      if (found.value.role === undefined) return ok(undefined);
      const { project, role } = found.value;
      if (role === "pm") {
        const refused = await this.solePmRefusalInTx(tx, scoped, [project], input.userId);
        if (refused) return refused;
      }
      await this.endProjectMembershipInTx(tx, scoped, project.id, input.userId);
      await this.audit.recordInTx(tx, scoped, {
        action: "m5.member.removed",
        resource: { type: "member", id: input.userId },
        organizationId: scoped.organizationId,
        projectId: project.id,
        details: { targetUserId: input.userId, scope: "project", projectIds: [project.id] },
        detailsSchemaVersion: 1,
      });
      return ok(undefined);
    });
  }

  /**
   * PM → Developer leaves them off the approver list until a PM adds them; Developer → PM drops
   * their list entry, since a PM approves anyway (ADR-027 r4.4).
   */
  async changeProjectRole(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly userId: UserId; readonly role: ProjectRole },
  ): Promise<Result<void>> {
    const scoped: CallContext = { ...ctx, projectId: input.projectId };
    await this.authorize(scoped, "project.member.manage", input.projectId, input.userId);
    return this.database.withTransaction(async (tx): Promise<Result<void>> => {
      await this.holdActorInTx(tx, scoped);
      const found = await this.lockProjectMemberInTx(tx, scoped, input.projectId, input.userId);
      if (!found.ok) return found;
      await this.authorize(scoped, "project.member.manage", input.projectId, input.userId);
      const { project, role } = found.value;
      if (role === undefined) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
      if (role === input.role) return ok(undefined);
      if (role === "pm") {
        const refused = await this.solePmRefusalInTx(tx, scoped, [project], input.userId);
        if (refused) return refused;
      }
      const wasApprover = await this.memberships.removeRunApproverInTx(
        tx,
        project.id,
        input.userId,
      );
      await this.memberships.setProjectRoleInTx(tx, project.id, input.userId, input.role);
      if (wasApprover) {
        await this.recordApproverRemovedInTx(tx, scoped, project.id, input.userId, "role_changed");
      }
      await this.audit.recordInTx(tx, scoped, {
        action: "m5.member.role_changed",
        resource: { type: "member", id: input.userId },
        organizationId: scoped.organizationId,
        projectId: project.id,
        details: { targetUserId: input.userId, scope: "project", from: role, to: input.role },
        detailsSchemaVersion: 1,
      });
      return ok(undefined);
    });
  }

  /**
   * Holds the actor's organization membership until commit, so the second `can()` in each
   * command's transaction can't be made stale by a removal or demotion (ADR-020 rule 1.5). A
   * target row the command will change is locked here too, in user-ID order, so that two people
   * acting on each other can't deadlock. Project roles are held by the project row lock.
   */
  private async holdActorInTx(tx: Tx, ctx: CallContext, targetUserId?: UserId): Promise<void> {
    if (ctx.actor.kind !== "user") return;
    const { userId } = ctx.actor;
    const lock = (id: UserId, strength: "update" | "share") =>
      this.memberships.lockOrgMemberInTx(tx, ctx.organizationId, id, strength);
    if (targetUserId !== undefined && targetUserId < userId) await lock(targetUserId, "update");
    await lock(userId, targetUserId === userId ? "update" : "share");
  }

  /**
   * The `can()` check for every command, made before its transaction and again inside it. A
   * sole-PM refusal passes through: the command repeats that check with the project rows locked,
   * and answers 409 `M5_SOLE_PM` naming the project.
   */
  private async authorize(
    ctx: CallContext,
    action: m5.PermissionAction,
    projectId?: ProjectId,
    targetUserId?: UserId,
  ): Promise<void> {
    const resource: m5.Resource =
      projectId === undefined
        ? { type: "organization", id: ctx.organizationId, organizationId: ctx.organizationId }
        : { type: "project", id: projectId, organizationId: ctx.organizationId, projectId };
    const decision = await this.permissions.can(
      ctx,
      action,
      resource,
      targetUserId === undefined ? {} : { targetUserId },
    );
    if (decision.allowed || decision.reason === "SOLE_PM") return;
    throw new ForbiddenError(decision.reason, { code: DENY_REASON_ERROR_CODES[decision.reason] });
  }

  /** The project's row locked and the person's role in it; refuses a gone or archived project. */
  private async lockProjectMemberInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
    userId: UserId,
  ): Promise<Result<{ readonly project: LockedProject; readonly role?: ProjectRole }>> {
    const project = await this.memberships.lockProjectInTx(tx, {
      organizationId: ctx.organizationId,
      projectId,
    });
    if (!project) return fail("notFound", "M5_PROJECT_NOT_FOUND", NOT_FOUND_MESSAGE);
    if (project.archived) return fail("conflict", "M5_PROJECT_ARCHIVED", ARCHIVED_MESSAGE);
    const role = (await this.memberships.projectRolesInTx(tx, [project.id], userId)).get(
      project.id,
    );
    return ok(role === undefined ? { project } : { project, role });
  }

  /**
   * `M5_SOLE_PM` when removing or demoting `userId` would leave one of these (locked) projects
   * without a PM; undefined when every project keeps one.
   */
  private async solePmRefusalInTx(
    tx: Tx,
    ctx: CallContext,
    projects: ReadonlyArray<LockedProject>,
    userId: UserId,
  ): Promise<Result<never> | undefined> {
    const ids = projects.map((project) => project.id);
    const roles = await this.memberships.projectRolesInTx(tx, ids, userId);
    const pmCounts = await this.memberships.pmCountsInTx(tx, ids);
    const orphaned = projects.filter(
      (project) => roles.get(project.id) === "pm" && pmCounts.get(project.id) === 1,
    );
    if (orphaned.length === 0) return undefined;
    const names = orphaned.map((project) => project.name).join(", ");
    const self = ctx.actor.kind === "user" && ctx.actor.userId === userId;
    const [summary] = self ? [] : await this.members.findSummariesInTx(tx, [userId]);
    const who = self ? "You are" : `${summary?.fullName ?? "This person"} is`;
    return fail(
      "conflict",
      "M5_SOLE_PM",
      `${who} the only PM of ${names}. Assign another PM first.`,
    );
  }

  /**
   * The shared part of removing and leaving: every project membership, then the organization's.
   * Returns the IDs of the projects left, or undefined when the person was not a member.
   */
  private async endOrgMembershipInTx(
    tx: Tx,
    ctx: CallContext,
    userId: UserId,
  ): Promise<Result<ProjectId[] | undefined>> {
    const { organizationId } = ctx;
    const orgRole = await this.memberships.lockOrgMemberInTx(tx, organizationId, userId);
    if (orgRole === undefined) return ok(undefined);
    // Checked again on the locked row: the person may have become the Owner meanwhile.
    if (orgRole === "owner") {
      return fail("denied", "M5_FORBIDDEN", "Transfer ownership before leaving.");
    }
    const projects = await this.memberships.lockMemberProjectsInTx(tx, organizationId, userId);
    const refused = await this.solePmRefusalInTx(tx, ctx, projects, userId);
    if (refused) return refused;
    for (const project of projects) {
      await this.endProjectMembershipInTx(
        tx,
        { ...ctx, projectId: project.id },
        project.id,
        userId,
      );
    }
    await this.memberships.deleteOrgMemberInTx(tx, organizationId, userId);
    return ok(projects.map((project) => project.id));
  }

  /** Approver list, membership and alert recipients of one project (ADR-027 r4.2). */
  private async endProjectMembershipInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
    userId: UserId,
  ): Promise<void> {
    const wasApprover = await this.memberships.removeRunApproverInTx(tx, projectId, userId);
    await this.memberships.deleteProjectMemberInTx(tx, projectId, userId);
    await this.monitoring.removeRecipientInTx(tx, ctx, { projectId, userId });
    if (wasApprover) {
      await this.recordApproverRemovedInTx(tx, ctx, projectId, userId, "member_removed");
    }
  }

  private async recordApproverRemovedInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
    userId: UserId,
    cause: "member_removed" | "role_changed",
  ): Promise<void> {
    await this.audit.recordInTx(tx, ctx, {
      action: "m5.project.approver_list_changed",
      resource: { type: "project", id: projectId },
      organizationId: ctx.organizationId,
      projectId,
      details: { addedUserIds: [], removedUserIds: [userId], cause },
      detailsSchemaVersion: 1,
    });
  }
}
