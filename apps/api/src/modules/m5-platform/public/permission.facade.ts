// C-001 facade (contracts.d.ts §5, DI token PERMISSION_SERVICE). No logic here (Repository-
// Structure §public rule 1): every call goes to the application PermissionService.
import { Injectable } from "@nestjs/common";
import type { CallContext, JobEnvelope, m5 } from "@chainops/contracts";
import { PermissionService } from "../application/permission.service.js";

type AnyAction = m5.PermissionAction | m5.SystemAction;

@Injectable()
export class PermissionFacade implements m5.PermissionService {
  constructor(private readonly permissions: PermissionService) {}

  can(
    ctx: CallContext,
    action: AnyAction,
    resource: m5.Resource,
    attrs?: m5.PermissionAttrs,
  ): Promise<m5.PermissionDecision> {
    return this.permissions.can(ctx, action, resource, attrs);
  }

  assertCan(
    ctx: CallContext,
    action: AnyAction,
    resource: m5.Resource,
    attrs?: m5.PermissionAttrs,
  ): Promise<{ readonly isSelfApproval?: boolean }> {
    return this.permissions.assertCan(ctx, action, resource, attrs);
  }

  forJob(payload: JobEnvelope, action: AnyAction): Promise<CallContext> {
    return this.permissions.forJob(payload, action);
  }

  evaluateMany(
    ctx: CallContext,
    actions: ReadonlyArray<m5.PermissionAction>,
    resource: m5.Resource,
    attrs?: m5.PermissionAttrs,
  ): Promise<ReadonlyMap<m5.PermissionAction, m5.PermissionDecision>> {
    return this.permissions.evaluateMany(ctx, actions, resource, attrs);
  }
}
