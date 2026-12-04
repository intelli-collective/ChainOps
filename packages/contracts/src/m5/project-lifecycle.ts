// @provider m5
// @consumers m1 (run start, webhook ingress, signer), m2 (attempt creation), m3 (watcher resume, rule enable), m4 (decideRun)
// C-002 project lifecycle guard (contracts.d.ts §5; ADR-020 rule 5, ADR-024).
import type { CallContext, ProjectId, ProjectLifecycle, Result, Tx } from "../common/index.js";

/**
 * C-002 — Project lifecycle guard.
 * @mode sync, in-process.
 * DI token: PROJECT_LIFECYCLE_SERVICE.
 */
export interface ProjectLifecycleService {
  /**
   * Takes `SELECT … FOR SHARE` on the project row inside the caller's transaction.
   * Returns notFound (M5_PROJECT_NOT_FOUND) for deleted, conflict (M5_PROJECT_ARCHIVED) for archived.
   */
  assertProjectActiveInTx(tx: Tx, ctx: CallContext, projectId: ProjectId): Promise<Result<void>>;
  /** Lock-free read for ingress code (webhook push → ignored "Project archived"). */
  getLifecycle(ctx: CallContext, projectId: ProjectId): Promise<ProjectLifecycle>;
}
