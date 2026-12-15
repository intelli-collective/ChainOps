// The Build stage (ADR-015 rules 4, 7.2, 7.3, 11; ADR-026 rule 3): install and compile in the run
// container with the network on, cut the network, then store the artifacts before any test code
// runs. The settings are the version this run was created with, never the project's latest.
import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ProjectId, RunId, RunOutcome } from "@chainops/contracts";
import { posix } from "node:path";
import { DatabaseService } from "../../../platform/db/database.service.js";
import type { StageLog } from "../domain/stage-log.js";
import { ArchiveTooLargeError, RunDockerClient } from "../infra/docker/run-docker.client.js";
import { PipelineConfigRepository } from "../infra/pipeline-config.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { ArtifactIngestService } from "./artifact-ingest.service.js";
import { StageCommandService, type StageCommandResult } from "./stage-command.service.js";

/**
 * Values passed in the environment of the Build commands. Empty until build variables exist
 * (LATER-M1-030); tests supply one to prove that the stored log masks it (#197).
 */
export const BUILD_ENV: unique symbol = Symbol.for("chainops.m1.BUILD_ENV");

export interface BuildRun {
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly containerId: string;
}

export type BuildResult =
  | { readonly status: "passed" }
  | {
      readonly status: "failed";
      readonly summary: string;
      readonly outcome: Extract<RunOutcome, "compile_failed" | "execution_error">;
    };

const MB = 1024 * 1024;

@Injectable()
export class BuildStageService {
  private readonly logger = new Logger(BuildStageService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly runs: RunsRepository,
    private readonly configs: PipelineConfigRepository,
    private readonly commands: StageCommandService,
    private readonly docker: RunDockerClient,
    private readonly ingest: ArtifactIngestService,
    private readonly config: ConfigService,
    @Inject(BUILD_ENV) private readonly env: Readonly<Record<string, string>>,
  ) {}

  async build(run: BuildRun, log: StageLog): Promise<BuildResult> {
    const failed = (
      summary: string,
      outcome: "compile_failed" | "execution_error" = "execution_error",
    ): BuildResult => {
      log.writeLine(summary);
      return { status: "failed", summary, outcome };
    };
    const settings = await this.settings(run);
    if (!settings) return failed("Pipeline settings unavailable");

    // One limit for the whole stage, not one per command.
    const signal = AbortSignal.timeout(
      this.config.getOrThrow<number>("CHAINOPS_STAGE_TIMEOUT_BUILD_MINUTES") * 60_000,
    );
    const target = { containerId: run.containerId, runId: run.runId };
    let networkOn = false;
    try {
      await this.docker.attachBuildNetwork(run.containerId, run.runId);
      networkOn = true;
      log.writeLine("Network on for install and compile.");

      const steps = [
        { name: "Install", command: settings.installCommand, summary: "Dependency install failed" },
        { name: "Compile", command: settings.buildCommand, summary: "Compile failed" },
      ] as const;
      for (const step of steps) {
        log.writeLine(`${step.name}: ${step.command}`);
        const result = await this.commands.run(
          target,
          { command: step.command, rootDirectory: settings.rootDirectory, env: this.env },
          log,
          signal,
        );
        const stop = this.refusal(result, step.summary);
        if (stop) return failed(stop.summary, stop.outcome);
      }

      // Nothing may still run, or write artifacts, once the network is gone (rule 4.2, 7.3).
      await this.docker.killProcesses(run.containerId, run.runId);
      await this.docker.detachNetworks(run.containerId, run.runId);
      networkOn = false;
      log.writeLine("Network cut before Test.");
      return await this.storeArtifacts(run, settings.rootDirectory, log, signal, failed);
    } finally {
      // A failed run is removed by Cleanup; this only keeps the network off meanwhile.
      if (networkOn) {
        await this.docker.detachNetworks(run.containerId, run.runId).catch((err: unknown) => {
          this.logger.warn({ event: "run.network_not_cut", runId: run.runId, err });
        });
      }
    }
  }

  private refusal(
    result: StageCommandResult,
    summary: string,
  ): { summary: string; outcome: "compile_failed" | "execution_error" } | undefined {
    if (result === "succeeded") return undefined;
    if (result === "failed") return { summary, outcome: "compile_failed" };
    if (result === "timed_out") return { summary: "Build timed out", outcome: "execution_error" };
    return { summary: "Compiler cache check failed", outcome: "execution_error" };
  }

  private async storeArtifacts(
    run: BuildRun,
    rootDirectory: string,
    log: StageLog,
    signal: AbortSignal,
    failed: (summary: string, outcome?: "compile_failed" | "execution_error") => BuildResult,
  ): Promise<BuildResult> {
    // ASSUMPTION: Hardhat writes to the default `artifacts` folder; a changed `paths.artifacts`
    // is not read, and the run ends Compile failed.
    const path = posix.join("/workspace", rootDirectory, "artifacts");
    // ASSUMPTION: the download may be twice the stored limit, since the compiler's `.output.json`
    // files are read but not stored (the largest of 50 MB of artifacts is about as big again).
    const maxBytes = this.config.getOrThrow<number>("CHAINOPS_RUN_ARTIFACTS_MAX_MB") * 2 * MB;
    let tar: Uint8Array | undefined;
    try {
      tar = await this.docker.getArchive(run.containerId, run.runId, path, maxBytes, signal);
    } catch (err) {
      if (err instanceof ArchiveTooLargeError) return failed("Build output is too large");
      throw err;
    }
    if (!tar) return failed("Compile produced no artifacts", "compile_failed");
    const stored = await this.ingest.ingestFromTar(run.projectId, run.runId, tar);
    if (!stored.ok) return failed(`Build output cannot be used: ${stored.reason}`);
    log.writeLine(`Stored ${stored.artifacts.length} artifacts.`);
    return { status: "passed" };
  }

  private async settings(run: BuildRun) {
    return this.database.withTransaction(async (tx) => {
      const [row] = await this.runs.findByIdsInTx(tx, run.projectId, [run.runId]);
      if (!row) return undefined;
      return this.configs.findByIdInTx(tx, run.projectId, row.configVersionId);
    });
  }
}
