// @provider m5
// @consumers m1 (pusher matching, C-033), m2, m3 (rule recipients), m4 (names on screens); CallContextFactory: m5 only
// C-003 call context and members directory (contracts.d.ts §5; ADR-002 rule 8, ADR-026 rule 12.2).
import type {
  CallContext,
  CorrelationId,
  OrgScope,
  ProjectId,
  SystemComponent,
  Tx,
  UserId,
} from "../common/index.js";

/** Display data for a user, safe for every project member. */
export interface UserSummary {
  readonly userId: UserId;
  readonly displayName: string;
  readonly email: string;
}

/**
 * C-003 (and C-033 pusher matching) — Members directory (ADR-028 rule 5.3).
 * @mode sync, in-process, read-only.
 * DI token: MEMBERS_DIRECTORY.
 */
export interface MembersDirectory {
  /** Case-insensitive, normalized e-mail match against CURRENT members of that project only. */
  findProjectMemberByEmail(
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null>;
  /** Same project member lookup using the caller's transaction (webhook ingress, C-033). */
  findProjectMemberByEmailInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null>;
  /** Keeps only users who are current members of the project (M3 rule-named recipients). */
  filterCurrentProjectMembers(
    ctx: CallContext,
    projectId: ProjectId,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyArray<UserId>>;
  /** Batched display read; removed users still resolve (history keeps their names). */
  getUserSummaries(
    ctx: CallContext,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyMap<UserId, UserSummary>>;
}

/**
 * Builds `CallContext` objects. Only the M5 guard and `forJob()` use it (BE-20).
 * DI token: CALL_CONTEXT_FACTORY.
 */
export interface CallContextFactory {
  /** API: from the verified session and the route's org/project path parameters. */
  fromRequest(request: unknown): Promise<CallContext>;
  /** System work with no user (sweepers, watchers). */
  forSystem(
    component: SystemComponent,
    scope: OrgScope & { readonly projectId?: ProjectId },
    correlationId: CorrelationId,
    onBehalfOfUserId?: UserId,
  ): CallContext;
}
