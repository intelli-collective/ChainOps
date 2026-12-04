// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3, m4, m5
// Call context, actor and transaction handle (contracts.d.ts §4; ADR-002 rule 8, ADR-008 rule 19).
import type { Brand, CorrelationId, OrganizationId, ProjectId, UserId } from "./brands.js";
import type { AuditResourceType } from "./enums.js";

/**
 * Closed list of system components that may act as `{ kind: 'system' }` (ADR-002 rule 8, BE-21).
 * PROPOSED list; each maps to the SystemAction values it may perform (Permission-Catalogue §4).
 */
export const SYSTEM_COMPONENT_VALUES = [
  "m1.github-webhook",
  "m1.run-executor",
  "m1.orphan-sweeper",
  "m1.wallet-generator",
  "m2.deployment-submitter",
  "m2.deployment-confirmer",
  "m2.registry-sync",
  "m2.reconciler",
  "m3.watcher",
  "m3.watcher-recovery",
  "m3.alert-evaluator",
  "m4.auto-approval",
  "m4.reevaluation",
  "m5.archive",
  "m5.org-delete",
  "m5.member-removal",
  "m5.notification-delivery",
  "m5.email",
  "platform.maintenance",
] as const;
export type SystemComponent = (typeof SYSTEM_COMPONENT_VALUES)[number];

/** Who is acting. DECIDED shape from ADR-002 rule 8. */
export type Actor =
  | { readonly kind: "user"; readonly userId: UserId }
  | {
      readonly kind: "system";
      readonly component: SystemComponent;
      readonly onBehalfOfUserId?: UserId;
    };

/** Built by the API guard from the session + path, or by `forJob()` from the job envelope. Never from client input. */
export interface CallContext {
  readonly actor: Actor;
  readonly organizationId: OrganizationId;
  readonly projectId?: ProjectId;
  readonly correlationId: CorrelationId;
}

/** Opaque Drizzle transaction handle exported from `apps/api/src/platform/db` (ADR-008 rule 19). */
export type Tx = Brand<object, "Tx">;

/** Scope every repository function receives (ADR-020 rule 7). */
export interface ProjectScope {
  readonly organizationId: OrganizationId;
  readonly projectId: ProjectId;
}
export interface OrgScope {
  readonly organizationId: OrganizationId;
}

/** Reference to a resource in audit events, notifications and permission checks. */
export interface ResourceRef {
  readonly type: AuditResourceType;
  readonly id: string;
}
