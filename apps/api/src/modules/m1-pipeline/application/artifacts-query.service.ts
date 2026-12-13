// Artifacts of one run for the run screen (M1.5.F01, F-03a): the C-017 rows plus the caller's
// project.view check, and a fingerprint recheck of each stored file. HTTP only.
import { Inject, Injectable } from "@nestjs/common";
import {
  type ArtifactId,
  type CallContext,
  type IsoUtcString,
  type m1,
  m5,
  type ProjectId,
  type Result,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { ArtifactsRepository } from "../infra/artifacts.repository.js";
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

const notFound = (): Result<never> => fail("notFound", "PLATFORM_NOT_FOUND", "Run not found.");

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
    // Every denial is 404, so another tenant's project looks like a missing one (API-06).
    const decision = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    if (!decision.allowed) return notFound();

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
}
