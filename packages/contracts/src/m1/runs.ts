// @provider m1
// @consumers m2 (preflight), m4 (reevaluation, review screen), m5 (dashboard, report)
// C-007 run reads and run evidence (contracts.d.ts §9; ADR-026 rule 13.3).
import type {
  ArtifactId,
  ArtifactKind,
  CallContext,
  CommitSha,
  DurationMs,
  IsoUtcString,
  PipelineConfigVersionId,
  ProjectId,
  Result,
  RunId,
  RunOutcome,
  RunStatus,
  RunTrigger,
  Sha256Hex,
  StageStatus,
  UserId,
} from "../common/index.js";

/** Artifact reference (ADR-026 rule 9.1). Artifacts are immutable: cache by ID. */
export interface ArtifactRef {
  readonly artifactId: ArtifactId;
  readonly runId: RunId;
  readonly contractName: string;
  /** Repo-relative source path (ADR-021 rule 4.2). */
  readonly sourcePath: string;
  readonly kind: ArtifactKind;
  readonly sha256: Sha256Hex;
}

/** Run evidence handed to M4 at stage time and later via `getEvidence` (ADR-026 rule 13.3). */
export interface RunEvidence {
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly runNumber: number;
  readonly branch: string;
  readonly commitSha: CommitSha;
  readonly trigger: RunTrigger;
  readonly triggeredByUserId: UserId | null;
  readonly githubPusherLogin: string | null;
  readonly configVersionId: PipelineConfigVersionId;
  readonly build: {
    readonly status: StageStatus;
    readonly compilerVersions: ReadonlyArray<string>;
  };
  readonly tests: {
    readonly status: StageStatus;
    readonly passed: number;
    readonly failed: number;
  };
  readonly artifacts: ReadonlyArray<ArtifactRef>;
  readonly toolVersions: Readonly<Record<string, string>>;
  /** Names only, never values (Gate1 OQ-31). */
  readonly buildVariableNames: ReadonlyArray<string>;
}

/** Batched run summary for lists and other modules' screens (ADR-002 rule 5). */
export interface RunSummary {
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly runNumber: number;
  readonly status: RunStatus;
  readonly outcome: RunOutcome | null;
  readonly branch: string;
  readonly commitSha: CommitSha | null;
  readonly trigger: RunTrigger;
  readonly triggeredByUserId: UserId | null;
  readonly createdAt: IsoUtcString;
  readonly finishedAt: IsoUtcString | null;
  readonly durationMs: DurationMs | null;
}

/**
 * C-007 — Run reads.
 * @provider m1  @consumers m2 (preflight: outcome, branch), m4 (reevaluation, review screen), m5 (dashboard, report)
 * @mode sync, in-process, read-only. notFound when the run is not in `ctx` scope.
 */
export interface RunReadService {
  getEvidence(ctx: CallContext, runId: RunId): Promise<Result<RunEvidence>>;
  getRunSummaries(
    ctx: CallContext,
    runIds: ReadonlyArray<RunId>,
  ): Promise<ReadonlyMap<RunId, RunSummary>>;
}
