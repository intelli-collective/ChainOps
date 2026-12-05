// Stand-in for M5's lifecycle commands: C-027 archive/restore, C-028 project delete,
// C-029 org delete and ownership transfer, C-031 createProject (TST-10, TST-11; ADR-024).
// In memory only. Archive, restore and delete move the shared ProjectLifecycleStandIn, so a
// consumer's guard sees the change. The stand-in does not call other modules' hooks, queue jobs
// or record audit events; the real command does all of that in one transaction.
// ASSUMPTION: permission (`project.archive`, …) is checked by the caller's guard, not here.
import type { CallContext, m5, ProjectId, Result, RunId } from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { fx } from "../../fixtures/index.js";
import { ProjectLifecycleStandIn } from "./project-lifecycle.stand-in.js";

type ProjectLifecycleCommands = m5.ProjectLifecycleCommands;
type Method = keyof ProjectLifecycleCommands;
type ResultOf<M extends Method> = Awaited<ReturnType<ProjectLifecycleCommands[M]>>;

/** ASSUMPTION: local first-run ID until M1 adds run fixtures (same UUIDv7 layout as fixtures). */
export const STAND_IN_FIRST_RUN_ID = "019ae000-0000-7000-8000-000000000e01" as RunId;

export interface ProjectLifecycleCommandsStandInOptions {
  /** Shared lifecycle state. Default: a new one with ChainVault active. */
  readonly lifecycle?: ProjectLifecycleStandIn;
  /** Project names for the typed delete confirmation. Default: ChainVault. */
  readonly projectNames?: ReadonlyArray<readonly [ProjectId, string]>;
  /** Fixed answers per method; they win over the built-in behaviour. */
  readonly results?: { readonly [M in Method]?: ResultOf<M> };
}

/** One command call, kept for assertions. */
export interface CommandCall<M extends string = string> {
  readonly method: M;
  readonly ctx: CallContext;
  readonly input: unknown;
}

export class ProjectLifecycleCommandsStandIn implements ProjectLifecycleCommands {
  readonly lifecycle: ProjectLifecycleStandIn;
  readonly calls: CommandCall<Method>[] = [];
  private readonly names: Map<ProjectId, string>;
  private readonly results: { [M in Method]?: ResultOf<M> };

  constructor(options: ProjectLifecycleCommandsStandInOptions = {}) {
    this.lifecycle = options.lifecycle ?? new ProjectLifecycleStandIn();
    this.names = new Map(
      options.projectNames ?? [[fx.project.chainVault.id, fx.project.chainVault.name]],
    );
    this.results = { ...options.results };
  }

  /** Test helper: fix the answer of one method. */
  respond<M extends Method>(method: M, result: ResultOf<M>): this {
    (this.results as Record<M, ResultOf<M>>)[method] = result;
    return this;
  }

  createProject(
    ctx: CallContext,
    input: m5.CreateProjectInput,
  ): Promise<Result<m5.CreateProjectResult>> {
    return this.answer("createProject", ctx, input, () =>
      ok({
        projectId: fx.project.chainVault.id,
        firstRunId: STAND_IN_FIRST_RUN_ID,
        firstRunNumber: 1,
        invitationIds: [],
      }),
    );
  }

  archiveProject(
    ctx: CallContext,
    input: Parameters<ProjectLifecycleCommands["archiveProject"]>[1],
  ): Promise<Result<{ readonly cancelledQueuedRunIds: ReadonlyArray<RunId> }>> {
    return this.answer("archiveProject", ctx, input, () => {
      if (this.lifecycle.lifecycleOf(input.projectId) === "deleted") return notFound();
      // ASSUMPTION: archiving an archived project is a no-op success (requestKey replay).
      this.lifecycle.setLifecycle(input.projectId, "archived");
      return ok({ cancelledQueuedRunIds: [] });
    });
  }

  restoreProject(
    ctx: CallContext,
    input: Parameters<ProjectLifecycleCommands["restoreProject"]>[1],
  ): Promise<Result<void>> {
    return this.answer("restoreProject", ctx, input, () => {
      if (this.lifecycle.lifecycleOf(input.projectId) === "deleted") return notFound();
      // ASSUMPTION: restoring an active project is a no-op success (requestKey replay).
      this.lifecycle.setLifecycle(input.projectId, "active");
      return ok(undefined);
    });
  }

  /** C-028: Archived only; typed confirmation = project name; a second delete is not found. */
  deleteProject(
    ctx: CallContext,
    input: Parameters<ProjectLifecycleCommands["deleteProject"]>[1],
  ): Promise<Result<void>> {
    return this.answer("deleteProject", ctx, input, () => {
      const lifecycle = this.lifecycle.lifecycleOf(input.projectId);
      if (lifecycle === "deleted") return notFound();
      if (lifecycle !== "archived") {
        return fail(
          "conflict",
          "M5_PROJECT_NOT_ARCHIVED",
          "Archive the project before deleting it.",
        );
      }
      if (input.confirmationText !== this.names.get(input.projectId)) {
        return fail(
          "invalidInput",
          "M5_CONFIRMATION_TEXT_MISMATCH",
          "Type the project name to confirm.",
        );
      }
      this.lifecycle.setLifecycle(input.projectId, "deleted");
      return ok(undefined);
    });
  }

  deleteOrganization(
    ctx: CallContext,
    input: Parameters<ProjectLifecycleCommands["deleteOrganization"]>[1],
  ): Promise<Result<{ readonly archivedProjectIds: ReadonlyArray<ProjectId> }>> {
    return this.answer("deleteOrganization", ctx, input, () => ok({ archivedProjectIds: [] }));
  }

  transferOwnership(
    ctx: CallContext,
    input: Parameters<ProjectLifecycleCommands["transferOwnership"]>[1],
  ): Promise<Result<void>> {
    return this.answer("transferOwnership", ctx, input, () => ok(undefined));
  }

  private answer<M extends Method>(
    method: M,
    ctx: CallContext,
    input: unknown,
    otherwise: () => ResultOf<M>,
  ): Promise<ResultOf<M>> {
    this.calls.push({ method, ctx, input });
    return Promise.resolve(this.results[method] ?? otherwise());
  }
}

function notFound(): Result<never> {
  return fail("notFound", "M5_PROJECT_NOT_FOUND", "Project not found.");
}
