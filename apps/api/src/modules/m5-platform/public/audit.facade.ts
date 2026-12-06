// C-004 facade (contracts.d.ts §6, DI token AUDIT_SERVICE). No logic here (Repository-Structure
// §public rule 1): every call goes to the application AuditService.
import { Injectable } from "@nestjs/common";
import type {
  AuditAction,
  AuditEventId,
  CallContext,
  m5,
  ProjectId,
  Tx,
} from "@chainops/contracts";
import { AuditService } from "../application/audit.service.js";
import type { Tx as DbTx } from "../../../platform/db/database.service.js";

type StandaloneAction =
  "m4.run.approval_refused" | "m1.signer.signing_refused" | "m1.signer.transaction_signed";

@Injectable()
export class AuditFacade implements m5.AuditService {
  constructor(private readonly audit: AuditService) {}

  recordInTx<A extends AuditAction>(
    tx: Tx,
    ctx: CallContext,
    event: m5.AuditEventInput<A>,
  ): Promise<AuditEventId> {
    // The contract's Tx is the opaque brand of the platform Drizzle transaction (ADR-008 rule 19).
    return this.audit.recordInTx(tx as DbTx, ctx, event);
  }

  recordStandalone<A extends StandaloneAction>(
    ctx: CallContext,
    event: m5.AuditEventInput<A>,
  ): Promise<AuditEventId> {
    return this.audit.recordStandalone(ctx, event);
  }

  listRecentForProject(
    ctx: CallContext,
    projectId: ProjectId,
    limit: number,
  ): Promise<ReadonlyArray<m5.AuditEvent>> {
    return this.audit.listRecentForProject(ctx, projectId, limit);
  }
}
