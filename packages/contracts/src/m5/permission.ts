// @provider m5
// @consumers m1, m2, m3, m4, m5 (API guard and every job handler)
// C-001 permission service (contracts.d.ts §5; ADR-020). Action codes: Permission-Catalogue.md.
import type {
  CallContext,
  AuditResourceType,
  OrganizationId,
  ProjectId,
  Reason,
  UserId,
} from "../common/index.js";
import type { PermissionDenyReason } from "../errors/index.js";
import type { JobEnvelope } from "../jobs/index.js";

/**
 * Closed list of user actions used by `@Requires(...)` and `can()`. One entry per row of
 * `04-Contracts/Permission-Catalogue.md`. DECIDED names from ADR-020 rule 1.3 plus PROPOSED additions
 * (marked in the catalogue).
 */
export type PermissionAction =
  // organization scope
  | "org.view"
  | "org.manage"
  | "org.github.manage"
  | "org.member.remove"
  | "org.leave"
  | "org.transferOwnership"
  | "org.delete"
  | "project.create"
  | "audit.view"
  // project scope
  | "project.view"
  | "project.member.manage"
  | "project.settings.edit"
  | "environment.edit"
  | "wallet.manage"
  | "policy.edit"
  | "policy.requireHumanApproval.edit"
  | "project.selfApproval.edit"
  | "project.approverList.edit"
  | "pipeline.configure"
  | "buildVariable.manage"
  | "run.start"
  | "run.cancel"
  | "run.rerun"
  | "run.approve"
  | "finding.acknowledge"
  | "deployment.request"
  | "deployment.retrySync"
  | "watcher.manage"
  | "alertRule.manage"
  | "alert.handle"
  | "project.archive"
  | "project.restore"
  | "project.delete"
  // user scope
  | "account.self"
  | "invitation.accept";

/** Actions only a system actor may perform (ADR-020 rules 3.6, 6.3). PROPOSED list. */
export type SystemAction =
  | "system.github.syncStatus"
  | "system.run.execute"
  | "system.run.cancelForArchive"
  | "system.containers.sweep"
  | "system.wallet.generate"
  | "system.deployment.submit"
  | "system.deployment.confirm"
  | "system.deployment.reconcile"
  | "system.registry.sync"
  | "system.watcher.lifecycle"
  | "system.watcher.run"
  | "system.alert.evaluate"
  | "system.run.autoApprove"
  | "system.policy.reevaluate"
  | "system.project.archiveEffects"
  | "system.org.deleteEffects"
  | "system.member.removalEffects"
  | "system.notification.deliver"
  | "system.email.send"
  | "system.maintenance.cleanup";

/** Permission resources = audit resource types + three that are never audit resources (PROPOSED; Conflict X-17). */
export type ResourceType = AuditResourceType | "build_variable" | "artifact" | "audit_event";

/** The resource an action targets, with its owning organization and project. */
export interface Resource {
  readonly type: ResourceType;
  readonly id: string;
  readonly organizationId: OrganizationId;
  readonly projectId?: ProjectId;
}

/** Facts M5 cannot know, passed by the owning module (ADR-020 rule 1.6). */
export interface PermissionAttrs {
  /** For `run.approve`: the run's initiator (`triggered_by_user_id`), or null if unmatched push (ADR-020 rule 3.4). */
  readonly runInitiatorUserId?: UserId | null;
  /** For member removal / leave / role change: the person affected. */
  readonly targetUserId?: UserId;
}

export type PermissionDecision =
  | { readonly allowed: true; readonly isSelfApproval?: boolean }
  | { readonly allowed: false; readonly reason: PermissionDenyReason };

/**
 * C-001 — M5 permission service. Default-deny; roles read live; a failure to decide is a denial.
 * @mode sync, in-process. `can()` never throws for a denial; it throws UnavailableError on DB failure.
 * DI token: PERMISSION_SERVICE.
 */
export interface PermissionService {
  can(
    ctx: CallContext,
    action: PermissionAction | SystemAction,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<PermissionDecision>;
  /** Same as `can()` but throws ForbiddenError on denial. */
  assertCan(
    ctx: CallContext,
    action: PermissionAction | SystemAction,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<{ readonly isSelfApproval?: boolean }>;
  /**
   * First call of every job handler (ADR-008 rule 24, ADR-020 rule 6.0). Validates the envelope,
   * reloads memberships, re-checks `action` for the actor, checks project lifecycle (unless the queue
   * implements archive/restore), and verifies payload IDs belong to `payload.projectId`.
   * Throws NonRetryableJobError on denial.
   */
  forJob(payload: JobEnvelope, action: PermissionAction | SystemAction): Promise<CallContext>;
  /** UI helper (ADR-027 rule 5.3): decisions for several actions on one resource, for hide/disable. */
  evaluateMany(
    ctx: CallContext,
    actions: ReadonlyArray<PermissionAction>,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<ReadonlyMap<PermissionAction, PermissionDecision>>;
}

/** Action availability for hide/disable (ADR-027 rule 5), from `PermissionService.evaluateMany`. */
export interface ActionAvailability {
  readonly action: PermissionAction;
  readonly visibility: "shown" | "disabled" | "hidden";
  readonly reason: Reason | null;
}
