// The C-008 RunSandbox for one run (ADR-015 r4.3, ADR-026 r13.2). M4's Slither stage receives it as
// an argument. It runs one fixed command in the run's own container and reads files from that
// container's workspace; it gives M4 no Docker access, no container id and no way to choose a flag.
// A new sandbox is opened per Slither stage and closed when the stage ends and again at Cleanup.
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { posix } from "node:path";
import type { DurationMs, m1, ProjectId, RunId } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { parseSlitherArgs, parseWorkspaceFile } from "../domain/sandbox-args.js";
import { SandboxError } from "../domain/sandbox-error.js";
import { readTarFiles, ArtifactTarError } from "../domain/artifact-tar.js";
import type { StageLog } from "../domain/stage-log.js";
import {
  slitherExecSpec,
  slitherOutputCleanupSpec,
  slitherVersionExecSpec,
  workspaceRealpathExecSpec,
  type ExecSpec,
} from "../infra/docker/exec-spec.js";
import { ArchiveTooLargeError, RunDockerClient } from "../infra/docker/run-docker.client.js";
import { PipelineConfigRepository } from "../infra/pipeline-config.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";

/** ADR-021 r4.2: one workspace file is at most 20 MiB. */
export const WORKSPACE_FILE_CAP_BYTES = 20 * 1024 * 1024;
// A tar adds a header block and padding around the file; a bigger archive cannot hold a smaller file.
const ARCHIVE_OVERHEAD_BYTES = 64 * 1024;
const SLITHER_LOG_REF = "stage-log:slither";
const VERSION = /^\d+\.\d+\.\d+$/;

export interface SandboxTarget {
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly containerId: string;
}

/**
 * What the stage runner holds. `capability` is the only thing M4 gets: a frozen object with the four
 * C-008 members. It holds no Docker client, no container id and no `close`, so M4 cannot reach them
 * (TypeScript `private` does not exist at runtime, so the class itself is never handed out).
 */
export interface OpenSandbox {
  readonly capability: m1.RunSandbox;
  close(): void;
}

/** The part of the Docker client the sandbox uses, so tests can replace it. */
export type SandboxDocker = Pick<
  RunDockerClient,
  "exec" | "detachNetworks" | "killProcesses" | "getArchive"
>;

@Injectable()
export class RunSandboxService {
  private readonly logger = new Logger(RunSandboxService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly runs: RunsRepository,
    private readonly configs: PipelineConfigRepository,
    private readonly docker: RunDockerClient,
    private readonly config: ConfigService,
  ) {}

  /**
   * `log` receives Slither's output (masked and capped by the stage log). The root directory is the
   * one of the settings this run was created with, never a value from M4.
   */
  async open(target: SandboxTarget, log: StageLog): Promise<OpenSandbox | undefined> {
    const settings = await this.database.withTransaction(async (tx) => {
      const [row] = await this.runs.findByIdsInTx(tx, target.projectId, [target.runId]);
      if (!row) return undefined;
      return this.configs.findByIdInTx(tx, target.projectId, row.configVersionId);
    });
    if (!settings) return undefined;
    const sandbox = new RunContainerSandbox(
      target,
      settings.rootDirectory,
      log,
      this.docker,
      this.config.getOrThrow<number>("CHAINOPS_STAGE_TIMEOUT_SLITHER_MINUTES") * 60_000,
      this.logger,
    );
    return { capability: sandbox.capability(), close: () => sandbox.close() };
  }
}

export class RunContainerSandbox {
  readonly runId: RunId;
  private closed = false;

  constructor(
    private readonly target: SandboxTarget,
    private readonly rootDirectory: string,
    private readonly log: StageLog,
    private readonly docker: SandboxDocker,
    private readonly maxTimeoutMs: number,
    private readonly logger: Pick<Logger, "warn">,
  ) {
    this.runId = target.runId;
  }

  /** The object M4 receives: the four members of C-008 and nothing else. */
  capability(): m1.RunSandbox {
    return Object.freeze({
      runId: this.runId,
      runTool: (
        tool: "slither",
        args: m1.SlitherArgs,
        options: { readonly timeoutMs: DurationMs },
      ) => this.runTool(tool, args, options),
      readWorkspaceFile: (relPath: string) => this.readWorkspaceFile(relPath),
      toolVersions: () => this.toolVersions(),
    });
  }

  /** What Cleanup does. Every later call throws `M1_SANDBOX_CLOSED`. */
  close(): void {
    this.closed = true;
  }

  async runTool(
    tool: "slither",
    args: m1.SlitherArgs,
    options: { readonly timeoutMs: DurationMs },
  ): Promise<m1.ToolRunResult> {
    this.assertOpen();
    const { jsonOutPath } = parseSlitherArgs(tool, args);
    const timeoutMs = options?.timeoutMs;
    if (typeof timeoutMs !== "number" || !Number.isFinite(timeoutMs) || timeoutMs < 1) {
      throw new SandboxError("M1_SANDBOX_ARGS_REJECTED");
    }
    const { containerId, runId } = this.target;
    const input = { rootDirectory: this.rootDirectory, jsonOutPath };
    // Build the specs first: a bad value fails before anything runs in the container.
    const cleanup = slitherOutputCleanupSpec(input);
    const command = slitherExecSpec(input);

    // ADR-015 r7.3: no network in this stage. Read the container back; fail closed.
    await this.docker.detachNetworks(containerId, runId);
    // What an earlier stage left running must not touch the scan.
    await this.docker.killProcesses(containerId, runId);
    // A file at the output path before the scan is not Slither's result.
    const removed = await this.exec(cleanup, AbortSignal.timeout(10_000));
    if (removed !== 0) throw new UnavailableError("docker");

    const signal = AbortSignal.timeout(Math.min(timeoutMs, this.maxTimeoutMs));
    const started = Date.now();
    let exitCode: number;
    try {
      exitCode = await this.exec(command, signal, (text) => this.log.write(text));
    } catch (error) {
      if (!signal.aborted) throw error;
      await this.docker.killProcesses(containerId, runId).catch((err: unknown) => {
        this.logger.warn({ event: "run.sandbox_kill_failed", runId, err });
      });
      return {
        exitCode: -1,
        timedOut: true,
        stdoutRef: SLITHER_LOG_REF,
        stderrRef: SLITHER_LOG_REF,
        durationMs: Date.now() - started,
      };
    }
    // Both streams go to the one stage log, so both references name it.
    return {
      exitCode,
      timedOut: false,
      stdoutRef: SLITHER_LOG_REF,
      stderrRef: SLITHER_LOG_REF,
      durationMs: Date.now() - started,
    };
  }

  async readWorkspaceFile(relPath: string): Promise<Uint8Array> {
    this.assertOpen();
    const path = posix.join("/workspace", this.rootDirectory, parseWorkspaceFile(relPath));
    const { containerId, runId } = this.target;

    // The archive call follows a symlinked parent folder. The real path must be the one asked for.
    let real = "";
    const code = await this.exec(
      workspaceRealpathExecSpec(path),
      AbortSignal.timeout(10_000),
      (text) => {
        if (real.length < 1024) real += text;
      },
    );
    if (code !== 0) throw new SandboxError("PLATFORM_NOT_FOUND");
    if (real.trim() !== path) throw new SandboxError("M1_SANDBOX_PATH_REJECTED");

    let archive: Uint8Array | undefined;
    try {
      archive = await this.docker.getArchive(
        containerId,
        runId,
        path,
        WORKSPACE_FILE_CAP_BYTES + ARCHIVE_OVERHEAD_BYTES,
        AbortSignal.timeout(60_000),
      );
    } catch (error) {
      if (error instanceof ArchiveTooLargeError)
        throw new SandboxError("M1_SANDBOX_FILE_TOO_LARGE");
      throw error;
    }
    if (archive === undefined) throw new SandboxError("PLATFORM_NOT_FOUND");
    try {
      const files = readTarFiles(archive, {
        maxTotalBytes: WORKSPACE_FILE_CAP_BYTES,
        maxFileBytes: WORKSPACE_FILE_CAP_BYTES,
        maxFiles: 1,
      });
      const [file] = files;
      // A directory that holds one file also gives one entry, named below the requested name.
      if (files.length !== 1 || !file || file.path !== posix.basename(path)) {
        throw new SandboxError("M1_SANDBOX_PATH_REJECTED");
      }
      return file.bytes;
    } catch (error) {
      if (error instanceof SandboxError) throw error;
      if (error instanceof ArtifactTarError) {
        throw new SandboxError(
          error.reason === "too_large" ? "M1_SANDBOX_FILE_TOO_LARGE" : "M1_SANDBOX_PATH_REJECTED",
        );
      }
      throw error;
    }
  }

  /**
   * The recorded versions of this run stay M4's fallback, so a failed query returns nothing instead of
   * an infrastructure error: a compiler cache that Test changed (exit 70) is a failed scan, which
   * `runTool` reports, not an outage. Closed is still an error.
   */
  async toolVersions(): Promise<Readonly<Record<string, string>>> {
    this.assertOpen();
    let text = "";
    try {
      const code = await this.exec(
        slitherVersionExecSpec(),
        AbortSignal.timeout(120_000),
        (chunk) => {
          if (text.length < 1024) text += chunk;
        },
      );
      const version = text.trim().split("\n").at(-1)?.trim() ?? "";
      if (code === 0 && VERSION.test(version)) return { slither: version };
    } catch (err: unknown) {
      this.logger.warn({ event: "run.sandbox_version_failed", runId: this.target.runId, err });
    }
    return {};
  }

  private exec(
    spec: ExecSpec,
    signal: AbortSignal,
    onOutput: (text: string) => void = () => undefined,
  ) {
    return this.docker.exec(this.target.containerId, this.target.runId, spec, onOutput, signal);
  }

  private assertOpen(): void {
    if (this.closed) throw new SandboxError("M1_SANDBOX_CLOSED");
  }
}
