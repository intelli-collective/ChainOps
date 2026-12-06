// C-002 facade (contracts.d.ts §5, DI token PROJECT_LIFECYCLE_SERVICE). No logic here
// (Repository-Structure §public rule 1): every call goes to the application service.
import { Injectable } from "@nestjs/common";
import type { CallContext, m5, ProjectId, ProjectLifecycle, Result, Tx } from "@chainops/contracts";
import type { Tx as DbTx } from "../../../platform/db/database.service.js";
import { ProjectLifecycleService } from "../application/project-lifecycle.service.js";

@Injectable()
export class ProjectLifecycleFacade implements m5.ProjectLifecycleService {
  constructor(private readonly lifecycle: ProjectLifecycleService) {}

  assertProjectActiveInTx(tx: Tx, ctx: CallContext, projectId: ProjectId): Promise<Result<void>> {
    // The contract's Tx is the opaque brand of the platform Drizzle transaction (ADR-008 rule 19).
    return this.lifecycle.assertProjectActiveInTx(tx as DbTx, ctx, projectId);
  }

  getLifecycle(ctx: CallContext, projectId: ProjectId): Promise<ProjectLifecycle> {
    return this.lifecycle.getLifecycle(ctx, projectId);
  }
}
