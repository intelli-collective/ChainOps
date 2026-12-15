// Turns the Build archive into stored artifacts (ADR-015 rule 11, ADR-026 rule 6). Called by the
// Build stage (#210) at the end of Build, before Test code runs.
// All or nothing (rule 6.4): files are written first, the rows are inserted in one statement, and
// any failure returns `ok: false` so the run ends Execution error. Content-addressed files are
// write-once, so a file left behind by a failed attempt is harmless and is reused by the next one.
import type { m1, ProjectId, RunId, Sha256Hex } from "@chainops/contracts";
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DatabaseService } from "../../../platform/db/database.service.js";
import {
  ArtifactExtractionError,
  type ExtractedArtifact,
  extractHardhatArtifacts,
  isUnreadArtifactFile,
} from "../domain/artifact-extraction.js";
import { ArtifactTarError, readTarFiles, type TarLimits } from "../domain/artifact-tar.js";
import { type ArtifactRow, ArtifactsRepository } from "../infra/artifacts.repository.js";
import {
  ARTIFACT_STORE,
  type ArtifactStore,
  ArtifactStoreError,
  type StoredArtifactFile,
} from "../public/artifact-store.js";

export type ArtifactIngestFailure =
  "unsafe_archive" | "archive_too_large" | "unreadable_artifact" | "storage_failed";

export type ArtifactIngestResult =
  | {
      readonly ok: true;
      readonly artifacts: ReadonlyArray<m1.ArtifactRef>;
      readonly reused: boolean;
    }
  | { readonly ok: false; readonly reason: ArtifactIngestFailure; readonly message: string };

export function toArtifactRef(row: ArtifactRow): m1.ArtifactRef {
  return {
    artifactId: row.id,
    runId: row.runId,
    contractName: row.contractName,
    sourcePath: row.sourceFile,
    kind: row.kind,
    sha256: row.sha256 as Sha256Hex,
  };
}

const MB = 1024 * 1024;

@Injectable()
export class ArtifactIngestService {
  constructor(
    private readonly database: DatabaseService,
    private readonly artifacts: ArtifactsRepository,
    @Inject(ARTIFACT_STORE) private readonly store: ArtifactStore,
    private readonly config: ConfigService,
  ) {}

  /** Limits from ADR-015 rule 6 (CHAINOPS_RUN_ARTIFACT*). */
  private limits(): TarLimits {
    return {
      maxTotalBytes: this.config.getOrThrow<number>("CHAINOPS_RUN_ARTIFACTS_MAX_MB") * MB,
      maxFileBytes: this.config.getOrThrow<number>("CHAINOPS_RUN_ARTIFACT_FILE_MAX_MB") * MB,
      maxFiles: this.config.getOrThrow<number>("CHAINOPS_RUN_ARTIFACT_MAX_FILES"),
    };
  }

  /**
   * `tar` is the archive of the run's `artifacts/` folder. Delivered twice: the second call finds
   * the run's rows and returns them (`reused: true`); it never inserts a second set (TST-08).
   */
  async ingestFromTar(
    projectId: ProjectId,
    runId: RunId,
    tar: Uint8Array,
  ): Promise<ArtifactIngestResult> {
    const existing = await this.database.withTransaction((tx) =>
      this.artifacts.listForRunInTx(tx, projectId, runId),
    );
    if (existing.length > 0)
      return { ok: true, artifacts: existing.map(toArtifactRef), reused: true };

    let extracted;
    try {
      extracted = extractHardhatArtifacts(readTarFiles(tar, this.limits(), isUnreadArtifactFile));
    } catch (error) {
      if (error instanceof ArtifactTarError) {
        const tooLarge = error.reason === "too_large" || error.reason === "too_many_files";
        return {
          ok: false,
          reason: tooLarge ? "archive_too_large" : "unsafe_archive",
          message: error.message,
        };
      }
      if (error instanceof ArtifactExtractionError) {
        return { ok: false, reason: "unreadable_artifact", message: error.message };
      }
      throw error;
    }

    try {
      const stored: { artifact: ExtractedArtifact; file: StoredArtifactFile }[] = [];
      for (const artifact of extracted) {
        stored.push({ artifact, file: await this.store.put(projectId, artifact.bytes) });
      }
      const inserted = await this.database.withTransaction((tx) =>
        this.artifacts.insertOnceInTx(
          tx,
          projectId,
          runId,
          stored.map(({ artifact, file }) => ({
            runId,
            projectId,
            contractName: artifact.contractName,
            sourceFile: artifact.sourceFile,
            kind: artifact.kind,
            storageKey: file.storageKey,
            sha256: file.sha256,
            sizeBytes: file.sizeBytes,
            compilerVersion: artifact.compilerVersion,
            compilerSettings: artifact.compilerSettings,
          })),
        ),
      );
      return { ok: true, artifacts: inserted.rows.map(toArtifactRef), reused: inserted.reused };
    } catch (error) {
      if (error instanceof ArtifactStoreError) {
        return { ok: false, reason: "storage_failed", message: error.message };
      }
      throw error;
    }
  }
}
