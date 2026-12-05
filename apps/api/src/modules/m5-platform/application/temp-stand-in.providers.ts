// TEMP-STAND-IN (T-M5-001, #114): fail-closed placeholders for the eight M5 facade tokens, so
// modules that inject them can boot before the real M5 services merge. Each real-service ticket
// removes its own binding; T-INT-009 checks that no TEMP-STAND-IN remains.
// They are NOT the test stand-ins (test/support/stand-ins/m5/): src must not import test code.
// Fail-closed (R1): permission checks always deny; every other call throws, so no change can
// commit without its audit event or notification (C-004, C-005).
import type { Provider } from "@nestjs/common";
import { type CallContext, m5 } from "@chainops/contracts";
import { ForbiddenError, NonRetryableJobError } from "../../../platform/errors/platform.error.js";

/** ASSUMPTION: ROLE_INSUFFICIENT is the denial reason while no real permission service exists. */
const DENY = {
  allowed: false,
  reason: "ROLE_INSUFFICIENT",
} as const satisfies m5.PermissionDecision;

/** TEMP-STAND-IN: denies every action. */
export class DenyAllPermissionService implements m5.PermissionService {
  can(): Promise<m5.PermissionDecision> {
    return Promise.resolve(DENY);
  }

  assertCan(): Promise<{ readonly isSelfApproval?: boolean }> {
    return Promise.reject(new ForbiddenError(DENY.reason));
  }

  forJob(): Promise<CallContext> {
    return Promise.reject(new NonRetryableJobError("M5_FORBIDDEN", DENY.reason));
  }

  evaluateMany(
    _ctx: CallContext,
    actions: ReadonlyArray<m5.PermissionAction>,
  ): Promise<ReadonlyMap<m5.PermissionAction, m5.PermissionDecision>> {
    return Promise.resolve(new Map(actions.map((action) => [action, DENY])));
  }
}

/**
 * A facade whose every method fails: the caller's transaction rolls back. Only the listed
 * methods exist, so Nest's lifecycle-hook probes (`onModuleInit`, …) see nothing. Methods
 * return a rejected Promise, except the synchronous ones named in `syncMethods`, which throw.
 */
export function notReady<T extends object>(
  facade: string,
  methods: ReadonlyArray<keyof T & string>,
  syncMethods: ReadonlyArray<keyof T & string> = [],
): T {
  const stub: Record<string, () => unknown> = {};
  for (const method of methods) {
    const error = () => new Error(`TEMP-STAND-IN: M5 ${facade}.${method} is not implemented yet`);
    stub[method] = syncMethods.includes(method)
      ? () => {
          throw error();
        }
      : () => Promise.reject(error());
  }
  return stub as T;
}

/** TEMP-STAND-IN bindings, one per token (contracts.d.ts §18). */
export const tempStandInProviders: Provider[] = [
  { provide: m5.PERMISSION_SERVICE, useClass: DenyAllPermissionService },
  {
    provide: m5.PROJECT_LIFECYCLE_SERVICE,
    useValue: notReady<m5.ProjectLifecycleService>("ProjectLifecycleService", [
      "assertProjectActiveInTx",
      "getLifecycle",
    ]),
  },
  {
    provide: m5.MEMBERS_DIRECTORY,
    useValue: notReady<m5.MembersDirectory>("MembersDirectory", [
      "findProjectMemberByEmail",
      "filterCurrentProjectMembers",
      "getUserSummaries",
    ]),
  },
  {
    provide: m5.CALL_CONTEXT_FACTORY,
    useValue: notReady<m5.CallContextFactory>(
      "CallContextFactory",
      ["fromRequest", "forSystem"],
      ["forSystem"],
    ),
  },
  {
    provide: m5.AUDIT_SERVICE,
    useValue: notReady<m5.AuditService>("AuditService", [
      "recordInTx",
      "recordStandalone",
      "listRecentForProject",
    ]),
  },
  {
    provide: m5.NOTIFICATION_SERVICE,
    useValue: notReady<m5.NotificationService>("NotificationService", ["publishInTx"]),
  },
  {
    provide: m5.PROJECT_LIFECYCLE_COMMANDS,
    useValue: notReady<m5.ProjectLifecycleCommands>("ProjectLifecycleCommands", [
      "createProject",
      "archiveProject",
      "restoreProject",
      "deleteProject",
      "deleteOrganization",
      "transferOwnership",
    ]),
  },
  {
    provide: m5.MEMBERSHIP_COMMANDS,
    useValue: notReady<m5.MembershipCommands>("MembershipCommands", [
      "removeProjectMember",
      "removeOrgMember",
      "leaveOrganization",
      "changeProjectRole",
      "setRunApprovers",
      "setSelfApproval",
    ]),
  },
];
