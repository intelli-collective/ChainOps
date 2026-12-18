import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { m1, m5, type m4, type CallContext, type ScanFailureReason } from "@chainops/contracts";
import { and, eq, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { DatabaseService } from "../../../platform/db/database.service.js";
import {
  ForbiddenError,
  NonRetryableJobError,
  PlatformError,
  ResultFailureError,
  UnavailableError,
} from "../../../platform/errors/platform.error.js";
import { securityScans } from "../infra/tables/security-scans.table.js";
import { normalizeDetectors, type ScanObservation } from "../domain/finding-normalization.js";
import { finishSucceededScanInTx } from "../infra/scan-observations.repository.js";
import { readSlitherOutput } from "./slither-output.js";

type Scan = typeof securityScans.$inferSelect;
type Binding = Pick<Scan, "runId" | "projectId" | "commitSha" | "branch">;
type Execution =
  { observations: readonly ScanObservation[] } | { failureReason: ScanFailureReason };

const notFound = () =>
  new ResultFailureError({
    category: "notFound",
    code: "PLATFORM_NOT_FOUND",
    message: "Run evidence not found.",
  });

function matchesBinding(a: Binding, b: Binding): boolean {
  return (
    a.runId === b.runId &&
    a.projectId === b.projectId &&
    a.commitSha === b.commitSha &&
    a.branch === b.branch
  );
}

function terminalResult(scan: Scan, binding: Binding): m4.SlitherStageResult {
  if (!matchesBinding(scan, binding)) throw notFound();
  // M1 owns recovery. A running claim is never reclaimed or executed again.
  if (scan.status === "running") {
    throw new NonRetryableJobError(
      "PLATFORM_INTERNAL_ERROR",
      "Slither scan already has a running claim.",
    );
  }
  return {
    scanId: scan.id,
    status: scan.status,
    ...(scan.failureReason === null ? {} : { failureReason: scan.failureReason }),
    findingCounts: scan.findingCounts,
  };
}

function nonblank(version: string | undefined): string | null {
  return version && /[^\p{White_Space}]/u.test(version) ? version : null;
}

/** PostgreSQL class 23: the data broke a constraint, so retrying the same write cannot help. */
function isConstraintViolation(error: unknown): boolean {
  for (let current = error, depth = 0; current && depth < 5; depth++) {
    const code = typeof current === "object" && "code" in current ? current.code : undefined;
    if (typeof code === "string" && code.startsWith("23")) return true;
    current = typeof current === "object" && "cause" in current ? current.cause : undefined;
  }
  return false;
}

function rethrowInfrastructure(error: unknown): void {
  if (error instanceof UnavailableError) throw new UnavailableError(error.dependency);
}

class PolicyStageUnavailableError extends PlatformError {
  constructor() {
    super(
      "PLATFORM_UNAVAILABLE",
      "TEMP-STAND-IN: M4 StageService.evaluatePolicy is not implemented yet",
    );
  }
}

@Injectable()
export class SlitherStageService implements m4.StageService {
  private readonly timeoutMs: number;

  constructor(
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    private readonly database: DatabaseService,
    config: ConfigService,
  ) {
    this.timeoutMs = config.getOrThrow<number>("CHAINOPS_STAGE_TIMEOUT_SLITHER_MINUTES") * 60_000;
  }

  async runSlither(
    ctx: CallContext,
    sandbox: m1.RunSandbox,
    evidence: m1.RunEvidence,
  ): Promise<m4.SlitherStageResult> {
    if (ctx.actor.kind !== "system" || ctx.actor.component !== "m1.run-executor") {
      throw new ForbiddenError("SYSTEM_ACTION_NOT_ALLOWED");
    }
    const projectId = ctx.projectId;
    if (!projectId || projectId !== evidence.projectId || sandbox.runId !== evidence.runId) {
      throw notFound();
    }
    await this.permissions.assertCan(ctx, "system.run.execute", {
      type: "project",
      id: projectId,
      projectId,
      organizationId: ctx.organizationId,
    });

    const persisted = await this.withDatabase(() => this.runs.getEvidence(ctx, evidence.runId));
    if (!persisted.ok) throw new ResultFailureError(persisted.error);
    const { runId, commitSha, branch } = persisted.value;
    const binding = { runId, projectId, commitSha, branch };
    if (
      persisted.value.projectId !== projectId ||
      !matchesBinding(binding, evidence) ||
      !/^[a-f0-9]{40}$/.test(commitSha) ||
      !/[^\p{White_Space}]/u.test(branch)
    ) {
      throw notFound();
    }

    const existing = await this.findScan(binding);
    if (existing) return terminalResult(existing, binding);
    if (persisted.value.build.status !== "passed" || persisted.value.tests.status !== "passed") {
      throw notFound();
    }

    const initialVersion = nonblank(persisted.value.toolVersions.slither);
    const [claimed] = await this.withDatabase(() =>
      this.database.db
        .insert(securityScans)
        .values({ ...binding, toolVersion: initialVersion })
        .onConflictDoNothing({ target: securityScans.runId })
        .returning(),
    );
    if (!claimed) return this.replayScan(binding);

    let toolVersion = initialVersion;
    let execution: Execution;
    try {
      toolVersion = nonblank((await sandbox.toolVersions()).slither) ?? initialVersion;
      execution = await this.execute(sandbox);
    } catch (error) {
      rethrowInfrastructure(error);
      execution = { failureReason: "tool_error" };
    }

    if ("observations" in execution) {
      const { observations } = execution;
      // Persist observations, counts and the terminal status in one transaction (R183-03).
      // No sandbox, scanner or network call happens inside it.
      try {
        const finished = await this.withDatabase(() =>
          this.database.withTransaction((tx) =>
            finishSucceededScanInTx(tx, claimed, observations, toolVersion),
          ),
        );
        return finished ? terminalResult(finished, binding) : this.replayScan(binding);
      } catch (error) {
        // The transaction rolled back, so no observation exists. Only a constraint violation is
        // final; an unavailable database leaves the claim for the existing recovery rules.
        if (!(error instanceof UnavailableError) || !isConstraintViolation(error.cause))
          throw error;
        execution = { failureReason: "unreadable_output" };
      }
    }
    return this.finishFailed(claimed, binding, execution.failureReason, toolVersion);
  }

  private async finishFailed(
    claimed: Scan,
    binding: Binding,
    failureReason: ScanFailureReason,
    toolVersion: string | null,
  ): Promise<m4.SlitherStageResult> {
    const [finished] = await this.withDatabase(() =>
      this.database.db
        .update(securityScans)
        .set({
          status: "failed",
          failureReason,
          toolVersion,
          finishedAt: sql`now()`,
          updatedAt: sql`now()`,
        })
        .where(
          and(
            eq(securityScans.id, claimed.id),
            eq(securityScans.projectId, binding.projectId),
            eq(securityScans.status, "running"),
          ),
        )
        .returning(),
    );
    return finished ? terminalResult(finished, binding) : this.replayScan(binding);
  }

  evaluatePolicy(): Promise<never> {
    return Promise.reject(new PolicyStageUnavailableError());
  }

  private async execute(sandbox: m1.RunSandbox): Promise<Execution> {
    // A new basename avoids collisions. M1 owns freshness and containment guarantees.
    const jsonOutPath = `.chainops-slither-${randomUUID()}.json`;
    const { exitCode, timedOut } = await sandbox.runTool(
      "slither",
      { target: ".", jsonOutPath },
      { timeoutMs: this.timeoutMs },
    );
    if (timedOut) return { failureReason: "timeout" };
    if (exitCode !== 0 && exitCode !== 255) return { failureReason: "tool_error" };

    let bytes: Uint8Array;
    try {
      bytes = await sandbox.readWorkspaceFile(jsonOutPath);
    } catch (error) {
      rethrowInfrastructure(error);
      const code =
        typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      return {
        failureReason:
          code === "M1_SANDBOX_CLOSED" || code === "M1_SANDBOX_ARGS_REJECTED"
            ? "tool_error"
            : "unreadable_output",
      };
    }
    const output = readSlitherOutput(bytes, exitCode);
    if (!("detectors" in output)) return output;
    if ((exitCode === 255) !== output.detectors.length > 0) return { failureReason: "tool_error" };
    // Unsupported or unsafe results make the whole scan unreadable, never a smaller clean one.
    const observations = normalizeDetectors(output.detectors);
    return observations === null ? { failureReason: "unreadable_output" } : { observations };
  }

  private async findScan(binding: Binding): Promise<Scan | undefined> {
    const [scan] = await this.withDatabase(() =>
      this.database.db
        .select()
        .from(securityScans)
        .where(
          and(
            eq(securityScans.runId, binding.runId),
            eq(securityScans.projectId, binding.projectId),
          ),
        ),
    );
    return scan;
  }

  private async replayScan(binding: Binding): Promise<m4.SlitherStageResult> {
    const scan = await this.findScan(binding);
    if (!scan) throw notFound();
    return terminalResult(scan, binding);
  }

  private async withDatabase<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      rethrowInfrastructure(error);
      throw new UnavailableError("database");
    }
  }
}
