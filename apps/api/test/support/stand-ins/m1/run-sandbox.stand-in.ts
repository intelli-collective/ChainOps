// Stand-in for M1's C-008 RunSandbox capability (TST-10, TST-11; ADR-026 rule 13.2).
// For M4's Slither stage tests: no Docker. Tests seed workspace files and the tool result.
// Errors are thrown with the M1_SANDBOX_* codes of Error-Codes.md.
// ASSUMPTION: contracts.d.ts names no error class for the sandbox; the stand-in throws
// `SandboxError` (a PlatformError with the catalogue code). Callers should check `code` only.
import type { DurationMs, ErrorCode, m1, RunId } from "@chainops/contracts";
import { PlatformError } from "../../../../src/platform/errors/platform.error.js";
import { m1Ids } from "./ids.js";

type RunSandbox = m1.RunSandbox;
type SlitherArgs = m1.SlitherArgs;
type ToolRunResult = m1.ToolRunResult;

export class SandboxError extends PlatformError {}

/** ADR-021 rule 4.2: workspace reads are capped at 20 MB. */
export const WORKSPACE_FILE_CAP_BYTES = 20 * 1024 * 1024;

export const cleanSlitherRun: ToolRunResult = {
  exitCode: 0,
  timedOut: false,
  stdoutRef: "log:slither:stdout",
  stderrRef: "log:slither:stderr",
  durationMs: 4_200,
};

export interface RunSandboxOptions {
  readonly runId?: RunId;
  /** Repo-relative path → content. */
  readonly files?: Readonly<Record<string, Uint8Array | string>>;
  readonly toolResult?: ToolRunResult;
  readonly toolVersions?: Readonly<Record<string, string>>;
}

export class RunSandboxStandIn implements RunSandbox {
  readonly runId: RunId;
  /** Every runTool call, for assertions. */
  readonly toolRuns: Array<{ args: SlitherArgs; timeoutMs: DurationMs }> = [];
  private closed = false;

  constructor(private readonly options: RunSandboxOptions = {}) {
    this.runId = options.runId ?? m1Ids.run128;
  }

  /** What M1's Cleanup stage does; every later call throws M1_SANDBOX_CLOSED. */
  close(): void {
    this.closed = true;
  }

  runTool(
    tool: "slither",
    args: SlitherArgs,
    options: { readonly timeoutMs: DurationMs },
  ): Promise<ToolRunResult> {
    return attempt(() => {
      this.assertOpen();
      const paths = [args.target, args.jsonOutPath, ...(args.filterPaths ?? [])];
      if (tool !== "slither" || paths.some((path) => !isSafeRelative(path))) {
        throw new SandboxError("M1_SANDBOX_ARGS_REJECTED");
      }
      this.toolRuns.push({ args, timeoutMs: options.timeoutMs });
      return this.options.toolResult ?? cleanSlitherRun;
    });
  }

  readWorkspaceFile(relPath: string): Promise<Uint8Array> {
    return attempt(() => {
      this.assertOpen();
      if (!isSafeRelative(relPath)) throw new SandboxError("M1_SANDBOX_PATH_REJECTED");
      const content = this.options.files?.[relPath];
      if (content === undefined) throw new SandboxError("PLATFORM_NOT_FOUND" satisfies ErrorCode);
      const bytes = typeof content === "string" ? new TextEncoder().encode(content) : content;
      if (bytes.byteLength > WORKSPACE_FILE_CAP_BYTES) {
        throw new SandboxError("M1_SANDBOX_FILE_TOO_LARGE");
      }
      return bytes;
    });
  }

  toolVersions(): Promise<Readonly<Record<string, string>>> {
    return attempt(() => {
      this.assertOpen();
      return this.options.toolVersions ?? { slither: "0.11.3", solc: "0.8.28" };
    });
  }

  private assertOpen(): void {
    if (this.closed) throw new SandboxError("M1_SANDBOX_CLOSED");
  }
}

/** Repo-relative only: no absolute path, drive letter, backslash or `..` segment. */
function isSafeRelative(path: string): boolean {
  if (path === "" || path.startsWith("/") || path.includes("\\") || /^[A-Za-z]:/.test(path)) {
    return false;
  }
  return !path.split("/").includes("..");
}

function attempt<T>(body: () => T): Promise<T> {
  try {
    return Promise.resolve(body());
  } catch (error) {
    return Promise.reject(error instanceof Error ? error : new Error(String(error)));
  }
}
