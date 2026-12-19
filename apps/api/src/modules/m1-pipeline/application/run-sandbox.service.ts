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
      // The whole-run limit (ADR-015 r6) counts from when the run began running, not from the
      // container: Checkout has already used part of it. A run with no start time fails closed.
      if (!row?.startedAt) return undefined;
      const config = await this.configs.findByIdInTx(tx, target.projectId, row.configVersionId);
      return config && { rootDirectory: config.rootDirectory, startedAt: row.startedAt.getTime() };
    });
    if (!settings) return undefined;
    const sandbox = new RunContainerSandbox(
      target,
      settings.rootDirectory,
      log,
      this.docker,
      this.config.getOrThrow<number>("CHAINOPS_STAGE_TIMEOUT_SLITHER_MINUTES") * 60_000,
      settings.startedAt + this.config.getOrThrow<number>("CHAINOPS_RUN_TIMEOUT_MINUTES") * 60_000,
      this.logger,
    );
    return { capability: sandbox.capability(), close: () => sandbox.close() };
  }
}

export class RunContainerSandbox {
  readonly runId: RunId;
  private closed = false;
  private readonly lifecycle = new AbortController();

  constructor(
    private readonly target: SandboxTarget,
    private readonly rootDirectory: string,
    private readonly log: StageLog,
    private readonly docker: SandboxDocker,
    private readonly maxTimeoutMs: number,
    /** End of the run's time budget (epoch ms): no call may outlive it. */
    private readonly deadlineAt: number,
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
    // A call still running is stopped; Cleanup removes the container anyway.
    this.lifecycle.abort();
  }

  /** A signal for one call: its own limit, the run's remaining budget, and Cleanup. */
  private signal(limitMs: number): AbortSignal {
    const left = Math.max(this.deadlineAt - Date.now(), 1);
    return AbortSignal.any([AbortSignal.timeout(Math.min(limitMs, left)), this.lifecycle.signal]);
  }

  /**
   * Runs one Docker step that takes no signal of its own, and stops waiting for it when the
   * step's limit, the run's budget or Cleanup ends it. The step itself is still bounded by the
   * Docker client's own request timeouts.
   */
  private async bounded<T>(step: () => Promise<T>, limitMs: number): Promise<T> {
    this.assertOpen();
    const signal = this.signal(limitMs);
    let onAbort: () => void = () => undefined;
    const ended = new Promise<never>((_resolve, reject) => {
      onAbort = () => reject(new UnavailableError("docker"));
      if (signal.aborted) onAbort();
      else signal.addEventListener("abort", onAbort, { once: true });
    });
    const running = step();
    running.catch(() => undefined);
    try {
      return await Promise.race([running, ended]);
    } catch (error) {
      // A step stopped by Cleanup reports the closed sandbox, not a Docker outage.
      this.assertOpen();
      throw error;
    } finally {
      signal.removeEventListener("abort", onAbort);
    }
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
    const started = Date.now();
    if (this.deadlineAt - started <= 0) {
      // The run's time budget is spent: do not start a scan.
      return this.result(-1, true, started);
    }
    const input = { rootDirectory: this.rootDirectory, jsonOutPath };
    // Build the specs first: a bad value fails before anything runs in the container.
    const cleanup = slitherOutputCleanupSpec(input);
    const command = slitherExecSpec(input);

    // ADR-015 r7.3: no network in this stage. Read the container back; fail closed.
    // These steps end with the run's budget and with Cleanup too, like the scan itself.
    try {
      await this.bounded(() => this.docker.detachNetworks(containerId, runId), 60_000);
      // What an earlier stage left running must not touch the scan.
      await this.bounded(() => this.docker.killProcesses(containerId, runId), 30_000);
    } catch (error) {
      // Budget spent during setup: the scan did not start, and no result is invented.
      if (Date.now() >= this.deadlineAt) return this.result(-1, true, started);
      throw error;
    }
    // A file at the output path before the scan is not Slither's result.
    const removed = await this.exec(cleanup, this.signal(10_000));
    if (removed !== 0) throw new UnavailableError("docker");

    const signal = this.signal(Math.min(timeoutMs, this.maxTimeoutMs));
    let exitCode: number;
    try {
      exitCode = await this.exec(command, signal, (text) => this.log.write(text));
    } catch (error) {
      this.assertOpen();
      if (!signal.aborted) throw error;
      await this.docker.killProcesses(containerId, runId).catch((err: unknown) => {
        this.logger.warn({ event: "run.sandbox_kill_failed", runId, err });
      });
      return this.result(-1, true, started);
    }
    // Both streams go to the one stage log, so both references name it.
    return this.result(exitCode, false, started);
  }

  private result(exitCode: number, timedOut: boolean, started: number): m1.ToolRunResult {
    return {
      exitCode,
      timedOut,
      stdoutRef: SLITHER_LOG_REF,
      stderrRef: SLITHER_LOG_REF,
      durationMs: Date.now() - started,
    };
  }

  async readWorkspaceFile(relPath: string): Promise<Uint8Array> {
    this.assertOpen();
    // Repository-relative, as C-008 says: the base is the repository root, not the root directory.
    const path = posix.join("/workspace", parseWorkspaceFile(relPath));
    const { containerId, runId } = this.target;

    // The archive call follows a symlinked parent folder. The real path must be the one asked for.
    let real = "";
    const code = await this.exec(workspaceRealpathExecSpec(path), this.signal(10_000), (text) => {
      if (real.length < 1024) real += text;
    });
    if (code !== 0) throw new SandboxError("PLATFORM_NOT_FOUND");
    if (real.trim() !== path) throw new SandboxError("M1_SANDBOX_PATH_REJECTED");

    let archive: Uint8Array | undefined;
    try {
      archive = await this.docker.getArchive(
        containerId,
        runId,
        path,
        WORKSPACE_FILE_CAP_BYTES + ARCHIVE_OVERHEAD_BYTES,
        this.signal(60_000),
      );
    } catch (error) {
      // A read stopped by Cleanup reports the closed sandbox.
      this.assertOpen();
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
      const code = await this.exec(slitherVersionExecSpec(), this.signal(120_000), (chunk) => {
        if (text.length < 1024) text += chunk;
      });
      const version = text.trim().split("\n").at(-1)?.trim() ?? "";
      if (code === 0 && VERSION.test(version)) return { slither: version };
    } catch (err: unknown) {
      // Cleanup during the query is a closed sandbox, not an unreadable version.
      this.assertOpen();
      if (err instanceof SandboxError) throw err;
      this.logger.warn({ event: "run.sandbox_version_failed", runId: this.target.runId, err });
    }
    return {};
  }

  private async exec(
    spec: ExecSpec,
    signal: AbortSignal,
    onOutput: (text: string) => void = () => undefined,
  ) {
    try {
      return await this.docker.exec(
        this.target.containerId,
        this.target.runId,
        spec,
        onOutput,
        signal,
      );
    } catch (error) {
      // A call stopped by Cleanup reports the closed sandbox, not a Docker outage.
      this.assertOpen();
      throw error;
    }
  }

  private assertOpen(): void {
    if (this.closed) throw new SandboxError("M1_SANDBOX_CLOSED");
  }
}
