// Stand-in for M5's C-002 project lifecycle guard (TST-10, TST-11; ADR-020 rule 5, ADR-024).
// In memory only. The real guard takes `SELECT … FOR SHARE` in the caller's transaction; the
// stand-in ignores `tx`.
import type { CallContext, m5, ProjectId, ProjectLifecycle, Result, Tx } from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { fx } from "../../fixtures/index.js";

type ProjectLifecycleService = m5.ProjectLifecycleService;

/** Seed: project ID → lifecycle. Default: ChainVault is active. */
export type ProjectLifecycleSeed = ReadonlyArray<readonly [ProjectId, ProjectLifecycle]>;

export class ProjectLifecycleStandIn implements ProjectLifecycleService {
  private readonly lifecycles: Map<ProjectId, ProjectLifecycle>;

  constructor(seed: ProjectLifecycleSeed = [[fx.project.chainVault.id, "active"]]) {
    this.lifecycles = new Map(seed);
  }

  assertProjectActiveInTx(_tx: Tx, ctx: CallContext, projectId: ProjectId): Promise<Result<void>> {
    return Promise.resolve(this.check(ctx, projectId));
  }

  /**
   * ASSUMPTION: an unknown project reads as "deleted" (the contract returns a lifecycle, never
   * null). If M5 decides otherwise, only this line and the C-002 suite change.
   */
  getLifecycle(_ctx: CallContext, projectId: ProjectId): Promise<ProjectLifecycle> {
    return Promise.resolve(this.lifecycles.get(projectId) ?? "deleted");
  }

  /** Test helper: change a project's lifecycle (e.g. archive it in the middle of a test). */
  setLifecycle(projectId: ProjectId, lifecycle: ProjectLifecycle): this {
    this.lifecycles.set(projectId, lifecycle);
    return this;
  }

  /** Synchronous read for the other M5 stand-ins. */
  lifecycleOf(projectId: ProjectId): ProjectLifecycle {
    return this.lifecycles.get(projectId) ?? "deleted";
  }

  private check(_ctx: CallContext, projectId: ProjectId): Result<void> {
    switch (this.lifecycleOf(projectId)) {
      case "active":
        return ok(undefined);
      case "archived":
        return fail("conflict", "M5_PROJECT_ARCHIVED", "This project is archived.");
      case "deleted":
        return fail("notFound", "M5_PROJECT_NOT_FOUND", "Project not found.");
    }
  }
}
