// Artifact reads for the screens (M1.5.F01 F-03a, M1.5.F02 F-03b): one run's artifacts, the
// project's list and one artifact. Each needs project.view; a shown fingerprint is rechecked
// against the stored file. HTTP only.
import { Inject, Injectable } from "@nestjs/common";
import {
  type ArtifactId,
  type ArtifactKind,
  type CallContext,
  type CommitSha,
  type IsoUtcString,
  type m1,
  m5,
  type ProjectId,
  type Result,
  type RunOutcome,
  type RunStatus,
  type Sha256Hex,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { bytecodeSizes } from "../domain/artifact-schema.js";
import {
  type ArtifactPosition,
  type ArtifactRunRow,
  ArtifactsRepository,
  type ProjectArtifactsFilter,
} from "../infra/artifacts.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { ARTIFACT_STORE, type ArtifactStore } from "../public/artifact-store.js";
import { recheckStoredArtifact } from "./artifact-recheck.js";
import { toArtifactRef } from "./artifact-ingest.service.js";

/** `verified`: the stored bytes still hash to the recorded SHA-256. `failed`: they do not. */
export type ArtifactIntegrity = "verified" | "failed";

export interface ArtifactView extends m1.ArtifactRef {
  readonly artifactId: ArtifactId;
  readonly sizeBytes: number;
  readonly compilerVersion: string;
  /** When the run stored the file (the "Generated" column of the Artifacts tab). */
  readonly createdAt: IsoUtcString;
  readonly integrity: ArtifactIntegrity;
}

export interface RunArtifacts {
  readonly runNumber: number;
  readonly items: ReadonlyArray<ArtifactView>;
}

export interface ArtifactRunView {
  readonly runNumber: number;
  readonly branch: string;
  readonly commitSha: CommitSha | null;
  readonly status: RunStatus;
  readonly outcome: RunOutcome | null;
}

export interface ProjectArtifactItem {
  readonly artifactId: ArtifactId;
  readonly contractName: string;
  readonly sourcePath: string;
  readonly kind: ArtifactKind;
  readonly compilerVersion: string;
  readonly createdAt: IsoUtcString;
  readonly run: ArtifactRunView & { readonly artifactCount: number };
}

export interface ProjectArtifacts {
  readonly items: ReadonlyArray<ProjectArtifactItem>;
  readonly nextCursor: string | null;
  /** The whole project's totals; the filters do not change them. */
  readonly counts: {
    readonly total: number;
    readonly deployable: number;
    readonly testOnly: number;
  };
  readonly runNumbers: ReadonlyArray<number>;
}

export interface ArtifactSummary {
  readonly artifactId: ArtifactId;
  readonly contractName: string;
  readonly sourcePath: string;
  readonly kind: ArtifactKind;
  readonly sha256: Sha256Hex;
  readonly sizeBytes: number;
  readonly compilerVersion: string;
  readonly createdAt: IsoUtcString;
  readonly integrity: ArtifactIntegrity;
  /** Null when the file failed its check or can't be read. */
  readonly bytecodeBytes: { readonly creation: number; readonly deployed: number | null } | null;
  readonly run: ArtifactRunView;
}

/** ASSUMPTION: the run filter offers the newest 100 runs that have artifacts. */
const MAX_RUN_CHOICES = 100;

const toRunView = (run: ArtifactRunRow): ArtifactRunView => ({
  runNumber: run.runNumber,
  branch: run.branch,
  commitSha: (run.commitSha ?? null) as CommitSha | null,
  status: run.status,
  outcome: run.outcome ?? null,
});

const notFound = (): Result<never> => fail("notFound", "PLATFORM_NOT_FOUND", "Run not found.");
const artifactNotFound = (): Result<never> =>
  fail("notFound", "PLATFORM_NOT_FOUND", "Artifact not found.");

@Injectable()
export class ArtifactsQueryService {
  constructor(
    private readonly database: DatabaseService,
    private readonly artifacts: ArtifactsRepository,
    private readonly runs: RunsRepository,
    @Inject(ARTIFACT_STORE) private readonly store: ArtifactStore,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
  ) {}

  /** `GET /projects/{projectId}/runs/{runNumber}/artifacts`, `project.view`. */
  async listForRunNumber(
    ctx: CallContext,
    projectId: ProjectId,
    runNumber: number,
  ): Promise<Result<RunArtifacts>> {
    if (!(await this.canView(ctx, projectId))) return notFound();

    const rows = await this.database.withTransaction(async (tx) => {
      const run = await this.runs.findByNumberInTx(tx, projectId, runNumber);
      return run ? this.artifacts.listForRunInTx(tx, projectId, run.id) : null;
    });
    if (rows === null) return notFound();

    // File reads happen outside the transaction.
    const items = await Promise.all(
      rows.map(async (row): Promise<ArtifactView> => {
        const check = await recheckStoredArtifact(this.store, row);
        return {
          ...toArtifactRef(row),
          sizeBytes: row.sizeBytes,
          compilerVersion: row.compilerVersion,
          createdAt: row.createdAt.toISOString() as IsoUtcString,
          integrity: check.ok ? "verified" : "failed",
        };
      }),
    );
    items.sort(
      (a, b) =>
        a.sourcePath.localeCompare(b.sourcePath, "en") ||
        a.contractName.localeCompare(b.contractName, "en"),
    );
    return ok({ runNumber, items });
  }

  /** `GET /projects/{projectId}/artifacts`, `project.view`: newest run first. */
  async listForProject(
    ctx: CallContext,
    projectId: ProjectId,
    filter: ProjectArtifactsFilter,
  ): Promise<Result<ProjectArtifacts>> {
    if (!(await this.canView(ctx, projectId))) return artifactNotFound();
    const data = await this.database.withTransaction(async (tx) => {
      // One extra row tells whether another page exists.
      const rows = await this.artifacts.listForProjectInTx(tx, projectId, {
        ...filter,
        limit: filter.limit + 1,
      });
      const page = rows.slice(0, filter.limit);
      return {
        page,
        more: rows.length > filter.limit,
        perRun: await this.artifacts.countByRunInTx(tx, projectId, [
          ...new Set(page.map((row) => row.artifact.runId)),
        ]),
        perKind: await this.artifacts.countByKindInTx(tx, projectId),
        runNumbers: await this.artifacts.runNumbersInTx(tx, projectId, MAX_RUN_CHOICES),
      };
    });

    const artifactCounts = new Map(data.perRun.map((row) => [row.runId, row.total]));
    const ofKind = (kind: ArtifactKind) =>
      data.perKind.find((row) => row.kind === kind)?.total ?? 0;
    const last = data.page.at(-1);
    return ok({
      items: data.page.map(({ artifact, run }) => ({
        artifactId: artifact.id,
        contractName: artifact.contractName,
        sourcePath: artifact.sourceFile,
        kind: artifact.kind,
        compilerVersion: artifact.compilerVersion,
        createdAt: artifact.createdAt.toISOString() as IsoUtcString,
        run: { ...toRunView(run), artifactCount: artifactCounts.get(artifact.runId) ?? 0 },
      })),
      nextCursor:
        data.more && last
          ? encodeArtifactCursor({
              runNumber: last.run.runNumber,
              sourceFile: last.artifact.sourceFile,
              contractName: last.artifact.contractName,
            })
          : null,
      counts: {
        total: ofKind("deployable") + ofKind("test_only"),
        deployable: ofKind("deployable"),
        testOnly: ofKind("test_only"),
      },
      runNumbers: data.runNumbers,
    });
  }

  /** `GET /projects/{projectId}/artifacts/{artifactId}`, `project.view`. */
  async getArtifact(
    ctx: CallContext,
    projectId: ProjectId,
    artifactId: ArtifactId,
  ): Promise<Result<ArtifactSummary>> {
    if (!(await this.canView(ctx, projectId))) return artifactNotFound();
    const found = await this.database.withTransaction((tx) =>
      this.artifacts.findWithRunInTx(tx, projectId, artifactId),
    );
    if (!found) return artifactNotFound();
    const { artifact, run } = found;

    // The file is read outside the transaction.
    const check = await recheckStoredArtifact(this.store, artifact);
    return ok({
      artifactId: artifact.id,
      contractName: artifact.contractName,
      sourcePath: artifact.sourceFile,
      kind: artifact.kind,
      sha256: artifact.sha256 as Sha256Hex,
      sizeBytes: artifact.sizeBytes,
      compilerVersion: artifact.compilerVersion,
      createdAt: artifact.createdAt.toISOString() as IsoUtcString,
      integrity: check.ok ? "verified" : "failed",
      bytecodeBytes: check.ok ? bytecodeSizes(check.bytes) : null,
      run: toRunView(run),
    });
  }

  /** Every denial is 404, so another tenant's project looks like a missing one (API-06). */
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

/** Opaque to clients: the position of the last row of a page (API-15). */
export function encodeArtifactCursor(position: ArtifactPosition): string {
  return Buffer.from(
    JSON.stringify([position.runNumber, position.sourceFile, position.contractName]),
  ).toString("base64url");
}

export function decodeArtifactCursor(cursor: string): ArtifactPosition | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (!Array.isArray(value) || value.length !== 3) return null;
    const [runNumber, sourceFile, contractName] = value as unknown[];
    // Values Postgres would reject (an int4 overflow, a NUL byte) are a bad cursor, not a 500.
    const storable = (text: unknown): text is string =>
      typeof text === "string" && !text.includes("\0");
    return Number.isInteger(runNumber) &&
      (runNumber as number) > 0 &&
      (runNumber as number) <= 2_147_483_647 &&
      storable(sourceFile) &&
      storable(contractName)
      ? { runNumber: runNumber as number, sourceFile, contractName }
      : null;
  } catch {
    return null;
  }
}
