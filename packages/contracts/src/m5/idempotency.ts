// @provider m5
// @consumers m4 (C-012); any module whose command owns its own Idempotency-Key handling
// C-039 idempotency store (contracts.d.ts §7a; Shared-Tables T-12; ADR-007 rule 12). A command that
// handles its own key claims it in the SAME transaction as its business change, so the claim, the
// stored response and the change commit or roll back together.
import type {
  CallContext,
  OrganizationId,
  ProjectId,
  RequestKey,
  ResourceRef,
  Tx,
} from "../common/index.js";

/** One idempotent command, identified by the caller's signed-in user (`ctx.actor`) and `requestKey`. */
export interface IdempotentCommand {
  readonly requestKey: RequestKey;
  /** Stable command name, e.g. `m4.decide-run`. A key reused for another operation is `reused`. */
  readonly operation: string;
  readonly organizationId: OrganizationId;
  readonly projectId: ProjectId;
  readonly resource: ResourceRef;
  /** JSON value; its canonical form is fingerprinted with operation, organization, project and resource. */
  readonly payload: unknown;
}

export type IdempotencyClaim =
  /** First use of the key: run the command, then `completeInTx` in the same transaction. */
  | { readonly kind: "claimed" }
  /** Same actor, key and fingerprint already completed: return `response` and write nothing. */
  | { readonly kind: "replay"; readonly response: unknown }
  /** Same actor and key, different operation, scope or payload (`PLATFORM_IDEMPOTENCY_KEY_REUSED`). */
  | { readonly kind: "reused" }
  /** Same key held by an unfinished request (`PLATFORM_IDEMPOTENCY_IN_PROGRESS`). */
  | { readonly kind: "in_progress" };

/**
 * C-039 — Idempotency store (transaction-aware).
 * @provider m5  @consumers m4
 * @mode sync, inside the caller's business transaction. DI token: IDEMPOTENCY_STORE.
 */
export interface IdempotencyStore {
  /** Needs a user actor; any other actor is a programmer error and throws. */
  claimInTx(tx: Tx, ctx: CallContext, command: IdempotentCommand): Promise<IdempotencyClaim>;
  /**
   * Stores the successful response for replay. Returns false when the response is over the T-12 size
   * cap: the claim is then released and a retry runs the command again.
   */
  completeInTx(
    tx: Tx,
    ctx: CallContext,
    requestKey: RequestKey,
    response: unknown,
  ): Promise<boolean>;
}
