// Stand-in for M5's C-001 permission service (TST-10, TST-11; ADR-020).
// In memory only. Default-deny like the real service: a test lists what it allows.
// The stand-in does not know roles; the test decides the answer per action (ADR-020 rule 1.6).
import type { CallContext, JobEnvelope, m5, PermissionDenyReason } from "@chainops/contracts";
import {
  ForbiddenError,
  NonRetryableJobError,
} from "../../../../src/platform/errors/platform.error.js";

type PermissionService = m5.PermissionService;
type PermissionDecision = m5.PermissionDecision;
type Resource = m5.Resource;
type PermissionAttrs = m5.PermissionAttrs;
type AnyAction = m5.PermissionAction | m5.SystemAction;

export interface PermissionStandInOptions {
  /** Actions that are allowed. `"all"` allows every action not listed in `deny`. Default: none. */
  readonly allow?: "all" | ReadonlyArray<AnyAction>;
  /** Actions denied with a given reason; wins over `allow`. */
  readonly deny?: Partial<Record<AnyAction, PermissionDenyReason>>;
  /** Reason for an action that is simply not allowed. Default: ROLE_INSUFFICIENT. */
  readonly defaultDenyReason?: PermissionDenyReason;
  /** `isSelfApproval` returned with an allowed `run.approve` (ADR-020 rule 3.4). */
  readonly selfApproval?: boolean;
}

/** One `can()` evaluation, kept so a test can assert which check ran. */
export interface PermissionCheck {
  readonly ctx: CallContext;
  readonly action: AnyAction;
  readonly resource: Resource;
  readonly attrs?: PermissionAttrs;
  readonly decision: PermissionDecision;
}

export class PermissionStandIn implements PermissionService {
  private allowAll: boolean;
  private readonly allowed: Set<AnyAction>;
  private readonly denied: Map<AnyAction, PermissionDenyReason>;
  private defaultDenyReason: PermissionDenyReason;
  private readonly selfApproval: boolean;
  /** Every decision in call order (`can`, `assertCan`, `forJob`, `evaluateMany`). */
  readonly checks: PermissionCheck[] = [];

  constructor(options: PermissionStandInOptions = {}) {
    this.allowAll = options.allow === "all";
    this.allowed = new Set(options.allow === "all" ? [] : (options.allow ?? []));
    this.denied = new Map(
      Object.entries(options.deny ?? {}) as [AnyAction, PermissionDenyReason][],
    );
    this.defaultDenyReason = options.defaultDenyReason ?? "ROLE_INSUFFICIENT";
    this.selfApproval = options.selfApproval ?? false;
  }

  /** Test helper: allow more actions after construction. */
  allow(...actions: AnyAction[]): this {
    for (const action of actions) {
      this.allowed.add(action);
      this.denied.delete(action);
    }
    return this;
  }

  /** Test helper: deny one action with a reason, e.g. a role change in the middle of a test. */
  deny(action: AnyAction, reason: PermissionDenyReason = this.defaultDenyReason): this {
    this.denied.set(action, reason);
    this.allowed.delete(action);
    return this;
  }

  /** Test helper: deny everything from now on (e.g. "user removed from the project"). */
  denyAll(reason?: PermissionDenyReason): this {
    this.allowAll = false;
    this.allowed.clear();
    if (reason !== undefined) this.defaultDenyReason = reason;
    return this;
  }

  can(
    ctx: CallContext,
    action: AnyAction,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<PermissionDecision> {
    return Promise.resolve(this.decide(ctx, action, resource, attrs));
  }

  async assertCan(
    ctx: CallContext,
    action: AnyAction,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<{ readonly isSelfApproval?: boolean }> {
    const decision = await this.can(ctx, action, resource, attrs);
    if (!decision.allowed) throw new ForbiddenError(decision.reason);
    return decision.isSelfApproval === undefined ? {} : { isSelfApproval: decision.isSelfApproval };
  }

  /**
   * Builds `ctx` from the envelope and re-checks `action` (ADR-020 rule 6.0).
   * ASSUMPTION: the stand-in checks only the envelope version and the action; the real service
   * also reloads memberships, the project lifecycle and payload ID ownership.
   */
  forJob(payload: JobEnvelope, action: AnyAction): Promise<CallContext> {
    if (payload.v !== 1) {
      return Promise.reject(
        new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Unknown job envelope version"),
      );
    }
    const ctx: CallContext = {
      actor: payload.actor,
      organizationId: payload.orgId,
      correlationId: payload.correlationId,
      ...(payload.projectId === undefined ? {} : { projectId: payload.projectId }),
    };
    const resource: Resource =
      payload.projectId === undefined
        ? { type: "organization", id: payload.orgId, organizationId: payload.orgId }
        : {
            type: "project",
            id: payload.projectId,
            organizationId: payload.orgId,
            projectId: payload.projectId,
          };
    const decision = this.decide(ctx, action, resource);
    if (!decision.allowed) {
      return Promise.reject(new NonRetryableJobError("M5_FORBIDDEN", decision.reason));
    }
    return Promise.resolve(ctx);
  }

  evaluateMany(
    ctx: CallContext,
    actions: ReadonlyArray<m5.PermissionAction>,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<ReadonlyMap<m5.PermissionAction, PermissionDecision>> {
    const result = new Map<m5.PermissionAction, PermissionDecision>();
    for (const action of actions) result.set(action, this.decide(ctx, action, resource, attrs));
    return Promise.resolve(result);
  }

  /** Test helper: the actions checked so far, in order. */
  checkedActions(): ReadonlyArray<AnyAction> {
    return this.checks.map((check) => check.action);
  }

  private decide(
    ctx: CallContext,
    action: AnyAction,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): PermissionDecision {
    const deniedReason = this.denied.get(action);
    let decision: PermissionDecision;
    if (action.startsWith("system.") && ctx.actor.kind !== "system") {
      // Permission-Catalogue K17: only a system component may perform a system action,
      // whatever the test allowed.
      decision = { allowed: false, reason: "SYSTEM_ACTION_NOT_ALLOWED" };
    } else if (deniedReason !== undefined) {
      decision = { allowed: false, reason: deniedReason };
    } else if (this.allowAll || this.allowed.has(action)) {
      decision =
        action === "run.approve"
          ? { allowed: true, isSelfApproval: this.selfApproval }
          : { allowed: true };
    } else {
      decision = { allowed: false, reason: this.defaultDenyReason };
    }
    this.checks.push(
      attrs === undefined
        ? { ctx, action, resource, decision }
        : { ctx, action, resource, attrs, decision },
    );
    return decision;
  }
}
