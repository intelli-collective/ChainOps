// C-007 run reads (ADR-026 rule 13.3) and the runs API reads (M1.4.F02, T-M1-022).
import { Inject, Injectable } from "@nestjs/common";
import {
  type CallContext,
  type CommitSha,
  type IsoUtcString,
  m1,
  m5,
  type Page,
  type ProjectId,
  type Result,
  type RunId,
  type Sha256Hex,
  type StageName,
  type StageStatus,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import {
  type ArtifactRow,
  type RunRow,
  RunsRepository,
  type StageRow,
} from "../infra/runs.repository.js";

type RunEvidence = m1.RunEvidence;
type RunSummary = m1.RunSummary;

/** One stage of a run for the run detail screen. The log location stays internal. */
export interface StageView {
  readonly name: StageName;
  readonly position: number;
  readonly status: StageStatus;
  readonly startedAt: IsoUtcString | null;
  readonly finishedAt: IsoUtcString | null;
  readonly durationMs: number | null;
  readonly isLogTruncated: boolean;
  readonly summary: string | null;
}

export interface RunDetail extends RunSummary {
  readonly stages: ReadonlyArray<StageView>;
}

const notFound = (): Result<never> => fail("notFound", "PLATFORM_NOT_FOUND", "Run not found.");

const iso = (value: Date | null): IsoUtcString | null =>
  value === null ? null : (value.toISOString() as IsoUtcString);

export function toRunSummary(run: RunRow): RunSummary {
  return {
    runId: run.id,
    projectId: run.projectId,
    runNumber: run.runNumber,
    status: run.status,
    outcome: run.outcome ?? null,
    branch: run.branch,
    commitSha: (run.commitSha ?? null) as CommitSha | null,
    trigger: run.trigger,
    triggeredByUserId: run.triggeredByUserId ?? null,
    createdAt: run.createdAt.toISOString() as IsoUtcString,
    finishedAt: iso(run.finishedAt),
    // ASSUMPTION: execution time, from the executor's start to the end of the run.
    durationMs:
      run.startedAt && run.finishedAt ? run.finishedAt.getTime() - run.startedAt.getTime() : null,
  };
}

export function toStageView(stage: StageRow): StageView {
  return {
    name: stage.name,
    position: stage.position,
    status: stage.status,
    startedAt: iso(stage.startedAt),
    finishedAt: iso(stage.finishedAt),
    durationMs: stage.durationMs ?? null,
    isLogTruncated: stage.isLogTruncated,
    summary: stage.summary ?? null,
  };
}

/** Only string values: `tool_versions` is jsonb written by the executor. */
function toolVersionsOf(value: unknown): Readonly<Record<string, string>> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
}

export function toRunEvidence(
  run: RunRow,
  stages: ReadonlyArray<StageRow>,
  runArtifacts: ReadonlyArray<ArtifactRow>,
): RunEvidence {
  const stageStatus = (name: StageName): StageStatus =>
    stages.find((stage) => stage.name === name)?.status ?? "pending";
  return {
    runId: run.id,
    projectId: run.projectId,
    runNumber: run.runNumber,
    branch: run.branch,
    // ASSUMPTION: a run that has not checked out yet has no SHA; the evidence carries "" until then.
    commitSha: (run.commitSha ?? "") as CommitSha,
    trigger: run.trigger,
    triggeredByUserId: run.triggeredByUserId ?? null,
    githubPusherLogin: run.githubPusherLogin ?? null,
    configVersionId: run.configVersionId,
    build: {
      status: stageStatus("build"),
      compilerVersions: [...new Set(runArtifacts.map((a) => a.compilerVersion))].sort(),
    },
    tests: {
      status: stageStatus("test"),
      passed: run.testsPassed ?? 0,
      failed: run.testsFailed ?? 0,
    },
    artifacts: runArtifacts.map((artifact) => ({
      artifactId: artifact.id,
      runId: artifact.runId,
      contractName: artifact.contractName,
      sourcePath: artifact.sourceFile,
      kind: artifact.kind,
      sha256: artifact.sha256 as Sha256Hex,
    })),
    toolVersions: toolVersionsOf(run.toolVersions),
    buildVariableNames: run.buildVariableNames,
  };
}

/** Opaque cursor: base64url of the last run number on the page (ADR-007 rule 10). */
export const encodeRunCursor = (runNumber: number): string =>
  Buffer.from(JSON.stringify({ n: runNumber })).toString("base64url");

/** The run number from a cursor, or null when the cursor is not one of ours. */
export function decodeRunCursor(cursor: string): number | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    const n = (value as { n?: unknown } | null)?.n;
    return typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

@Injectable()
export class RunReadServiceImpl implements m1.RunReadService {
  constructor(
    private readonly database: DatabaseService,
    private readonly runs: RunsRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
  ) {}

  /**
   * C-007. In scope = the run belongs to `ctx.projectId`.
   * ASSUMPTION: a context without a project sees no runs; every consumer today (M2 preflight,
   * M4 review and reevaluation, M5 dashboard and report) works inside one project.
   */
  async getEvidence(ctx: CallContext, runId: RunId): Promise<Result<RunEvidence>> {
    const projectId = ctx.projectId;
    if (projectId === undefined) return notFound();
    return this.database.withTransaction(async (tx) => {
      const [run] = await this.runs.findByIdsInTx(tx, projectId, [runId]);
      if (!run) return notFound();
      const stages = await this.runs.stagesInTx(tx, projectId, run.id);
      const runArtifacts = await this.runs.artifactsInTx(tx, projectId, run.id);
      return ok(toRunEvidence(run, stages, runArtifacts));
    });
  }

  async getRunSummaries(
    ctx: CallContext,
    runIds: ReadonlyArray<RunId>,
  ): Promise<ReadonlyMap<RunId, RunSummary>> {
    const projectId = ctx.projectId;
    if (projectId === undefined || runIds.length === 0) return new Map();
    const rows = await this.database.withTransaction((tx) =>
      this.runs.findByIdsInTx(tx, projectId, runIds),
    );
    const byId = new Map(rows.map((row) => [row.id, toRunSummary(row)]));
    // Request order, as the stand-in returns them.
    return new Map(
      runIds.flatMap((id) => {
        const summary = byId.get(id);
        return summary ? [[id, summary] as const] : [];
      }),
    );
  }

  /** `GET /projects/{projectId}/runs`: newest first, `project.view` (Permission-Catalogue row 10). */
  async listRuns(
    ctx: CallContext,
    projectId: ProjectId,
    page: { readonly limit: number; readonly beforeRunNumber: number | null },
  ): Promise<Result<Page<RunSummary>>> {
    if (!(await this.canView(ctx, projectId))) return notFound();
    // One extra row tells whether another page exists.
    const rows = await this.database.withTransaction((tx) =>
      this.runs.listInTx(tx, projectId, page.limit + 1, page.beforeRunNumber),
    );
    const items = rows.slice(0, page.limit);
    const last = items.at(-1);
    return ok({
      items: items.map(toRunSummary),
      nextCursor: rows.length > page.limit && last ? encodeRunCursor(last.runNumber) : null,
    });
  }

  /** `GET /projects/{projectId}/runs/{runNumber}` with its stages in pipeline order. */
  async getRun(
    ctx: CallContext,
    projectId: ProjectId,
    runNumber: number,
  ): Promise<Result<RunDetail>> {
    if (!(await this.canView(ctx, projectId))) return notFound();
    return this.database.withTransaction(async (tx) => {
      const run = await this.runs.findByNumberInTx(tx, projectId, runNumber);
      if (!run) return notFound();
      const stages = await this.runs.stagesInTx(tx, projectId, run.id);
      return ok({ ...toRunSummary(run), stages: stages.map(toStageView) });
    });
  }

  /**
   * Every denial is 404, so another tenant's project looks the same as a missing one
   * (API-06; project.view denies only with NOT_PROJECT_MEMBER or PROJECT_NOT_FOUND).
   */
  private async canView(ctx: CallContext, projectId: ProjectId): Promise<boolean> {
    const decision = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    return decision.allowed;
  }
}
