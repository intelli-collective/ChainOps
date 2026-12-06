// C-001 permission service (ADR-020; Permission-Catalogue). Loads live facts on every call (rule
// 1.5: roles never come from the session or a cache), then asks the pure policy. A denial is a
// value; a database failure throws UnavailableError, so a failure to decide is never an allow.
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  CallContext,
  JobEnvelope,
  m5,
  OrganizationId,
  ProjectId,
  UserId,
} from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import {
  ForbiddenError,
  NonRetryableJobError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import { systemActionRule, userActionRule } from "../domain/permissions.matrix.js";
import {
  decideForSystem,
  decideForUser,
  DENY_REASON_ERROR_CODES,
  type ProjectFacts,
  type SystemFacts,
  type UserFacts,
} from "../domain/permissions.policy.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";
import { PermissionFactsRepository } from "../infra/permission-facts.repository.js";
import { ProjectsRepository } from "../infra/projects.repository.js";

type AnyAction = m5.PermissionAction | m5.SystemAction;

/** The project a resource names: `resource.projectId`, or the project itself. */
function projectIdOf(resource: m5.Resource): ProjectId | undefined {
  if (resource.projectId !== undefined) return resource.projectId;
  return resource.type === "project" ? (resource.id as ProjectId) : undefined;
}

function scopeMismatch(ctx: CallContext, resource: m5.Resource): "org" | "project" | undefined {
  if (ctx.organizationId !== resource.organizationId) return "org";
  const projectId = projectIdOf(resource);
  if (ctx.projectId !== undefined && projectId !== undefined && ctx.projectId !== projectId) {
    return "project";
  }
  return undefined;
}

@Injectable()
export class PermissionService {
  private readonly emailVerificationRequired: boolean;

  constructor(
    private readonly database: DatabaseService,
    private readonly organizations: OrganizationsRepository,
    private readonly projects: ProjectsRepository,
    private readonly facts: PermissionFactsRepository,
    config: ConfigService,
  ) {
    // The key is api-only (Configuration-List.md), so it is undefined in the worker.
    // ASSUMPTION: job re-checks skip K2; the API applied it when the request was accepted. If
    // the lead adds the key to the worker schema, K2 also applies to user-action job re-checks.
    this.emailVerificationRequired =
      config.get<string>("CHAINOPS_EMAIL_VERIFICATION") === "required";
  }

  async can(
    ctx: CallContext,
    action: AnyAction,
    resource: m5.Resource,
    attrs?: m5.PermissionAttrs,
  ): Promise<m5.PermissionDecision> {
    const [decision] = await this.decideAll(ctx, [action], resource, attrs);
    // decideAll returns one decision per action asked.
    return decision as m5.PermissionDecision;
  }

  async assertCan(
    ctx: CallContext,
    action: AnyAction,
    resource: m5.Resource,
    attrs?: m5.PermissionAttrs,
  ): Promise<{ readonly isSelfApproval?: boolean }> {
    const decision = await this.can(ctx, action, resource, attrs);
    if (!decision.allowed) {
      throw new ForbiddenError(decision.reason, { code: DENY_REASON_ERROR_CODES[decision.reason] });
    }
    return decision.isSelfApproval === undefined ? {} : { isSelfApproval: decision.isSelfApproval };
  }

  /**
   * Builds `ctx` from the envelope and re-checks `action` for the job's actor (ADR-020 rule 6.0).
   * OPEN: ADR-020 rule 6.0 also says `forJob` verifies that payload IDs belong to
   * `payload.projectId`. `JobEnvelope` carries only `orgId` and `projectId`, so there is nothing
   * more to check without a contract change (asked in #143); handlers check their own IDs.
   */
  async forJob(payload: JobEnvelope, action: AnyAction): Promise<CallContext> {
    if (payload.v !== 1) {
      throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Unknown job envelope version");
    }
    const ctx: CallContext = {
      actor: payload.actor,
      organizationId: payload.orgId,
      correlationId: payload.correlationId,
      ...(payload.projectId === undefined ? {} : { projectId: payload.projectId }),
    };
    const resource: m5.Resource =
      payload.projectId === undefined
        ? { type: "organization", id: payload.orgId, organizationId: payload.orgId }
        : {
            type: "project",
            id: payload.projectId,
            organizationId: payload.orgId,
            projectId: payload.projectId,
          };
    const decision = await this.can(ctx, action, resource);
    if (!decision.allowed) throw new NonRetryableJobError("M5_FORBIDDEN", decision.reason);
    return ctx;
  }

  async evaluateMany(
    ctx: CallContext,
    actions: ReadonlyArray<m5.PermissionAction>,
    resource: m5.Resource,
    attrs?: m5.PermissionAttrs,
  ): Promise<ReadonlyMap<m5.PermissionAction, m5.PermissionDecision>> {
    const decisions = await this.decideAll(ctx, actions, resource, attrs);
    return new Map(
      actions.map((action, index) => [action, decisions[index] as m5.PermissionDecision]),
    );
  }

  /** One fact load for all actions, then one pure decision per action (in order). */
  private async decideAll(
    ctx: CallContext,
    actions: ReadonlyArray<AnyAction>,
    resource: m5.Resource,
    attrs?: m5.PermissionAttrs,
  ): Promise<m5.PermissionDecision[]> {
    try {
      return await this.database.db.transaction(async (transaction) => {
        const tx = transaction as Tx;
        const actor = ctx.actor;
        if (actor.kind === "system") {
          const facts = await this.loadSystemFacts(tx, ctx, actions, resource);
          return actions.map((action) => decideForSystem(actor.component, action, facts));
        }
        const facts = await this.loadUserFacts(tx, ctx, actor.userId, actions, resource, attrs);
        return actions.map((action) => decideForUser(actor.userId, action, facts, attrs));
      });
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
  }

  private async loadProject(
    tx: Tx,
    organizationId: OrganizationId,
    projectId: ProjectId | undefined,
  ): Promise<ProjectFacts | undefined> {
    if (projectId === undefined) return undefined;
    const row = await this.projects.findInTx(tx, { organizationId, projectId });
    return row && { archived: row.archivedAt !== null, allowSelfApproval: row.allowSelfApproval };
  }

  private async loadSystemFacts(
    tx: Tx,
    ctx: CallContext,
    actions: ReadonlyArray<AnyAction>,
    resource: m5.Resource,
  ): Promise<SystemFacts> {
    const mismatch = scopeMismatch(ctx, resource);
    const projectId = projectIdOf(resource);
    const rules = actions.map((action) => systemActionRule(action));
    const organizationId = resource.organizationId;
    const needsProject = rules.some((rule) => rule?.lifecycle === "refuseArchived");
    const needsOrg = rules.some((rule) => rule?.lifecycle === "orgAlive");
    return {
      ...(mismatch === undefined ? {} : { scopeMismatch: mismatch }),
      projectRequested: projectId !== undefined,
      ...(needsProject && mismatch === undefined
        ? { project: await this.loadProject(tx, organizationId, projectId) }
        : {}),
      orgAlive:
        needsOrg && mismatch === undefined
          ? (await this.organizations.findInTx(tx, { organizationId })) !== undefined
          : false,
    };
  }

  private async loadUserFacts(
    tx: Tx,
    ctx: CallContext,
    userId: UserId,
    actions: ReadonlyArray<AnyAction>,
    resource: m5.Resource,
    attrs: m5.PermissionAttrs = {},
  ): Promise<UserFacts> {
    const base = {
      emailVerificationRequired: this.emailVerificationRequired,
      onApproverList: false,
      targetIsSolePmInOrg: false,
      actorIsSolePmInOrg: false,
      targetIsSolePmInProject: false,
    };
    const user = await this.facts.findUserInTx(tx, userId);
    const projectId = projectIdOf(resource);
    const rules = actions.map((action) => userActionRule(action));
    const mismatch = scopeMismatch(ctx, resource);
    const needsTenant = rules.some((rule) => rule !== undefined && rule.scope !== "account");
    if (!user || !needsTenant || mismatch !== undefined) {
      return {
        ...base,
        ...(user === undefined ? {} : { user }),
        ...(mismatch === undefined ? {} : { scopeMismatch: mismatch }),
        projectRequested: projectId !== undefined,
      };
    }

    const organizationId = resource.organizationId;
    const project = await this.loadProject(tx, organizationId, projectId);
    const orgMember = await this.organizations.findMemberInTx(tx, { organizationId }, userId);
    const projectMember =
      project && projectId !== undefined
        ? await this.projects.findMemberInTx(tx, { organizationId, projectId }, userId)
        : undefined;
    const needs = (flag: (rule: NonNullable<(typeof rules)[number]>) => boolean) =>
      rules.some((rule) => rule !== undefined && flag(rule));

    const onApproverList =
      projectMember?.role === "developer" && projectId !== undefined && needs((r) => !!r.approval)
        ? (await this.projects.listRunApproverIdsInTx(tx, { organizationId, projectId })).includes(
            userId,
          )
        : false;
    const target = attrs.targetUserId;
    const owner =
      target !== undefined && needs((r) => !!r.ownerProtected)
        ? await this.organizations.findOwnerInTx(tx, { organizationId })
        : undefined;
    const targetSolePm =
      target !== undefined &&
      needs((r) => r.solePm === "targetInOrg" || r.solePm === "targetInProject")
        ? await this.facts.soleProjectPmInOrgInTx(tx, organizationId, target)
        : [];
    const actorSolePm = needs((r) => r.solePm === "actorInOrg")
      ? await this.facts.soleProjectPmInOrgInTx(tx, organizationId, userId)
      : [];

    return {
      ...base,
      user,
      projectRequested: projectId !== undefined,
      ...(project === undefined ? {} : { project }),
      ...(orgMember === undefined ? {} : { orgRole: orgMember.role }),
      ...(projectMember === undefined ? {} : { projectRole: projectMember.role }),
      onApproverList,
      ...(owner === undefined ? {} : { ownerUserId: owner.userId }),
      targetIsSolePmInOrg: targetSolePm.length > 0,
      targetIsSolePmInProject: projectId !== undefined && targetSolePm.includes(projectId),
      actorIsSolePmInOrg: actorSolePm.length > 0,
    };
  }
}
