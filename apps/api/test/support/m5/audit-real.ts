// Test support for the real M5 audit service (#132, TST-11): the service wired to a test
// transaction. Its own "standalone" transaction becomes a savepoint inside that transaction, so
// nothing it writes outlives the test.
import type { m5 } from "@chainops/contracts";
import { AuditService } from "../../../src/modules/m5-platform/application/audit.service.js";
import { AuditEventsRepository } from "../../../src/modules/m5-platform/infra/audit-events.repository.js";
import { AuditFacade } from "../../../src/modules/m5-platform/public/audit.facade.js";
import type { DatabaseService, Tx } from "../../../src/platform/db/database.service.js";

/** The real C-004 facade reading and writing through `tx`. */
export function realAudit(tx: Tx | undefined): m5.AuditService {
  if (!tx) throw new Error("realAudit: no transaction open");
  const database = {
    db: tx,
    withTransaction: <T>(operation: (inner: Tx) => Promise<T>) =>
      tx.transaction((inner) => operation(inner as Tx)),
  } as unknown as DatabaseService;
  return new AuditFacade(new AuditService(database, new AuditEventsRepository()));
}
