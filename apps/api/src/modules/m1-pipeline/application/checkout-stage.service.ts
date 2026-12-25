// The Checkout stage (ADR-015 rule 8): a token for this run only, the source of the exact commit,
// and a run container that holds it. The token never reaches the container, a log or an error.
import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ProjectId, RunId } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { repackSource, SourceArchiveError } from "../domain/source-tar.js";
import type { StageLog } from "../domain/stage-log.js";
import { RunDockerClient } from "../infra/docker/run-docker.client.js";
import {
  SOURCE_ARCHIVE_CLIENT,
  type SourceArchiveClient,
  SourceUnavailableError,
} from "../infra/github/source-archive.client.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { InstallationTokenService } from "./installation-token.service.js";

// ASSUMPTION: a project has no more source files than this.
const MAX_SOURCE_FILES = 20_000;

export interface CheckoutRun {
  readonly projectId: ProjectId;
  readonly runId: RunId;
  /** "" for a run that has no commit yet: a run a person starts (ADR-024 rule 6.3). */
  readonly commitSha: string;
  readonly branch: string;
}

export interface CheckoutResult {
  readonly status: "passed" | "failed";
  readonly summary?: string;
  /** Set as soon as a container exists, also on failure, so that Cleanup removes it. */
  readonly containerId?: string;
}

@Injectable()
export class CheckoutStageService {
  private readonly logger = new Logger(CheckoutStageService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly repositories: GithubRepositoriesRepository,
    private readonly tokens: InstallationTokenService,
    @Inject(SOURCE_ARCHIVE_CLIENT) private readonly source: SourceArchiveClient,
    private readonly docker: RunDockerClient,
    private readonly config: ConfigService,
    private readonly runs: RunExecutionRepository,
  ) {}

  async checkout(run: CheckoutRun, log: StageLog): Promise<CheckoutResult> {
    let containerId: string | undefined;
    const failed = (summary: string): CheckoutResult => {
      log.writeLine(summary);
      return { status: "failed", summary, ...(containerId && { containerId }) };
    };
    try {
      const imageDigest = this.config.get<string>("CHAINOPS_RUNNER_IMAGE_DIGEST");
      if (!imageDigest) return failed("Runner image is not set up");
      const row = await this.database.withTransaction((tx) =>
        this.repositories.findProjectSourceInTx(tx, run.projectId),
      );
      if (row?.installationStatus !== "connected" || row.repository.status !== "connected") {
        return failed("Repository is not connected");
      }
      const signal = AbortSignal.timeout(
        this.config.getOrThrow<number>("CHAINOPS_STAGE_TIMEOUT_CHECKOUT_MINUTES") * 60_000,
      );
      const { commitSha, tar, fileCount } = await this.fetchSource(run, row, log, signal);

      const deadline =
        Math.floor(Date.now() / 1000) +
        this.config.getOrThrow<number>("CHAINOPS_RUN_TIMEOUT_MINUTES") * 60;
      containerId = await this.docker.create({ runId: run.runId, imageDigest, deadline });
      await this.docker.start(containerId, run.runId);
      await this.docker.putArchive(containerId, run.runId, tar, signal);

      log.writeLine(`Checked out commit ${commitSha}: ${fileCount} files.`);
      return { status: "passed", containerId };
    } catch (err) {
      this.logger.warn({ event: "run.checkout_failed", runId: run.runId, err });
      if (err instanceof SourceUnavailableError && err.reason === "not_found") {
        return failed("Commit not found on GitHub");
      }
      if (err instanceof SourceArchiveError) {
        return failed(`Source archive cannot be used: ${err.reason}`);
      }
      return failed("Checkout failed");
    }
  }

  /** Never throws: a container that stays is left for the orphan sweeper. */
  async remove(containerId: string, runId: RunId): Promise<boolean> {
    try {
      await this.docker.remove(containerId, runId);
      return true;
    } catch (err) {
      this.logger.warn({ event: "run.container_not_removed", runId, err });
      return false;
    }
  }

  /** The token exists only inside this method (ADR-018 rule 4.1). */
  private async fetchSource(
    run: CheckoutRun,
    row: NonNullable<Awaited<ReturnType<GithubRepositoriesRepository["findProjectSourceInTx"]>>>,
    log: StageLog,
    signal: AbortSignal,
  ) {
    const maxBytes =
      this.config.getOrThrow<number>("CHAINOPS_RUN_SOURCE_ARCHIVE_MAX_MB") * 1024 * 1024;
    const { token } = await this.tokens.mintCheckoutToken(
      row.githubInstallationId,
      row.repository.githubRepoId,
    );
    log.addSecret(token);
    let archive: Uint8Array;
    let commitSha = run.commitSha;
    try {
      if (commitSha === "") {
        commitSha = await this.source.resolveHead({
          token,
          fullName: row.repository.fullName,
          branch: run.branch,
          signal,
        });
        // Recorded before the download, so the run and its evidence name what was built.
        await this.database.withTransaction((tx) =>
          this.runs.recordCommitInTx(tx, { projectId: run.projectId, runId: run.runId }, commitSha),
        );
      }
      archive = await this.source.download({
        token,
        fullName: row.repository.fullName,
        commitSha,
        maxBytes,
        signal,
      });
    } finally {
      await this.tokens.revoke(token).catch((err: unknown) => {
        // The token expires by itself within one hour.
        this.logger.warn({ event: "run.token_not_revoked", runId: run.runId, err });
      });
    }
    const source = repackSource(archive, {
      maxTotalBytes: maxBytes,
      maxFileBytes: maxBytes,
      maxFiles: MAX_SOURCE_FILES,
    });
    return { commitSha, ...source };
  }
}
