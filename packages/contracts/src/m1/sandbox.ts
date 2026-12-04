// @provider m1
// @consumers m4 (Slither stage only)
// C-008 RunSandbox capability object (contracts.d.ts §9; ADR-026 rule 13.2). Passed as an argument, never injected: no DI token.
import type { DurationMs, RunId } from "../common/index.js";

/** Typed Slither arguments; M1 builds the argv and rejects anything outside this schema (ADR-026 rule 13.2). */
export interface SlitherArgs {
  /** Repo-relative target, default ".". */
  readonly target: string;
  /** Workspace-relative output path for `--json`. */
  readonly jsonOutPath: string;
  readonly excludeDetectors?: ReadonlyArray<string>;
  readonly filterPaths?: ReadonlyArray<string>;
}
export interface ToolRunResult {
  readonly exitCode: number;
  readonly timedOut: boolean;
  /** References to masked, size-capped logs held by M1 (never raw streams). */
  readonly stdoutRef: string;
  readonly stderrRef: string;
  readonly durationMs: DurationMs;
}

/**
 * C-008 — RunSandbox capability object. Valid for one run until Cleanup; afterwards every
 * method throws M1_SANDBOX_CLOSED. No network during Slither (Gate1 OQ-12). No Docker access for M4.
 * @provider m1  @consumers m4 (Slither stage only)
 * @mode sync, in-process, passed as an argument (never injected).
 */
export interface RunSandbox {
  readonly runId: RunId;
  runTool(
    tool: "slither",
    args: SlitherArgs,
    options: { readonly timeoutMs: DurationMs },
  ): Promise<ToolRunResult>;
  /** Repo-relative path; `..`, absolute paths and symlinks are refused (M1_SANDBOX_PATH_REJECTED); 20 MB cap. */
  readWorkspaceFile(relPath: string): Promise<Uint8Array>;
  toolVersions(): Promise<Readonly<Record<string, string>>>;
}
