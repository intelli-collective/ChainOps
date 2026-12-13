// C-017 ArtifactReadService (ADR-026 rule 9), replacing the TEMP-STAND-IN. Read-only, in-process.
// Scope = the project of `ctx` (the same rule as C-007): a context without a project sees nothing.
// Every read that returns file content checks the stored bytes against the recorded SHA-256 first
// (rule 9.3), so a file changed on disk is refused instead of being served.
import type { ArtifactId, CallContext, m1, Result, RunId, Sha256Hex } from "@chainops/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { parseStoredArtifact } from "../domain/artifact-schema.js";
import { type ArtifactRow, ArtifactsRepository } from "../infra/artifacts.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { ARTIFACT_STORE, type ArtifactStore } from "../public/artifact-store.js";
import { recheckStoredArtifact } from "./artifact-recheck.js";
import { toArtifactRef } from "./artifact-ingest.service.js";

const notFound = (): Result<never> => fail("notFound", "PLATFORM_NOT_FOUND", "Artifact not found.");
const runNotFound = (): Result<never> => fail("notFound", "PLATFORM_NOT_FOUND", "Run not found.");
const integrityFailed = (): Result<never> =>
  fail(
    "ineligible",
    "M1_ARTIFACT_INTEGRITY_FAILED",
    "This artifact failed its integrity check and can't be deployed.",
  );

@Injectable()
export class ArtifactReadServiceImpl implements m1.ArtifactReadService {
  constructor(
    private readonly database: DatabaseService,
    private readonly artifacts: ArtifactsRepository,
    private readonly runs: RunsRepository,
    @Inject(ARTIFACT_STORE) private readonly store: ArtifactStore,
  ) {}

  async listForRun(ctx: CallContext, runId: RunId): Promise<Result<ReadonlyArray<m1.ArtifactRef>>> {
    const projectId = ctx.projectId;
    if (projectId === undefined) return runNotFound();
    return this.database.withTransaction(async (tx) => {
      const [run] = await this.runs.findByIdsInTx(tx, projectId, [runId]);
      if (!run) return runNotFound();
      const rows = await this.artifacts.listForRunInTx(tx, projectId, runId);
      return ok(
        rows
          .map(toArtifactRef)
          .sort(
            (a, b) =>
              a.sourcePath.localeCompare(b.sourcePath, "en") ||
              a.contractName.localeCompare(b.contractName, "en"),
          ),
      );
    });
  }

  async get(ctx: CallContext, artifactId: ArtifactId): Promise<Result<m1.ArtifactDetail>> {
    const row = await this.find(ctx, artifactId);
    if (!row) return notFound();
    const file = await this.verified(row);
    if (!file) return integrityFailed();
    return ok({
      ref: toArtifactRef(row),
      abi: file.abi,
      compilerVersion: row.compilerVersion,
      sizeBytes: row.sizeBytes,
    });
  }

  async getDeployableArtifact(
    ctx: CallContext,
    artifactId: ArtifactId,
  ): Promise<Result<m1.DeployableArtifact>> {
    const row = await this.find(ctx, artifactId);
    if (!row) return notFound();
    if (row.kind !== "deployable") {
      return fail(
        "ineligible",
        "M1_ARTIFACT_NOT_DEPLOYABLE",
        "Test-only contracts can't be deployed.",
      );
    }
    const file = await this.verified(row);
    if (!file) return integrityFailed();
    return ok({
      artifactId: row.id,
      runId: row.runId,
      projectId: row.projectId,
      kind: "deployable",
      sha256: row.sha256 as Sha256Hex,
      creationBytecode: file.creationBytecode,
      abi: file.abi,
    });
  }

  private async find(ctx: CallContext, artifactId: ArtifactId): Promise<ArtifactRow | undefined> {
    const projectId = ctx.projectId;
    if (projectId === undefined) return undefined;
    return this.database.withTransaction((tx) =>
      this.artifacts.findByIdInTx(tx, projectId, artifactId),
    );
  }

  /**
   * The parsed file if its bytes still match the recorded fingerprint, else null. A file that
   * no longer parses counts as failed too: ingestion validated it, so something changed it.
   */
  private async verified(row: ArtifactRow) {
    const check = await recheckStoredArtifact(this.store, row);
    if (!check.ok) return null;
    try {
      return parseStoredArtifact(check.bytes);
    } catch {
      return null;
    }
  }
}
