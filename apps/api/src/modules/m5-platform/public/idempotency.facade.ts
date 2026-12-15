// C-039 facade (contracts.d.ts §7a, DI token IDEMPOTENCY_STORE). No logic here (Repository-Structure
// §public rule 1): every call goes to the application IdempotencyService.
import { Injectable } from "@nestjs/common";
import type { CallContext, m5, RequestKey, Tx } from "@chainops/contracts";
import { IdempotencyService } from "../application/idempotency.service.js";
import type { Tx as DbTx } from "../../../platform/db/database.service.js";

@Injectable()
export class IdempotencyFacade implements m5.IdempotencyStore {
  constructor(private readonly idempotency: IdempotencyService) {}

  claimInTx(tx: Tx, ctx: CallContext, command: m5.IdempotentCommand): Promise<m5.IdempotencyClaim> {
    // The contract's Tx is the opaque brand of the platform Drizzle transaction (ADR-008 rule 19).
    return this.idempotency.claimInTx(tx as DbTx, ctx, command);
  }

  completeInTx(
    tx: Tx,
    ctx: CallContext,
    requestKey: RequestKey,
    response: unknown,
  ): Promise<boolean> {
    return this.idempotency.completeInTx(tx as DbTx, ctx, requestKey, response);
  }
}
