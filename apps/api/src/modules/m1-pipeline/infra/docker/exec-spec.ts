// The sole exec-create builder (ADR-015 rules 4, 5.1 and 9.1). The socket proxy does not filter
// request bodies and exec create accepts `Privileged` and `User`, so both are fixed here. A command
// comes from the project's pipeline settings and only ever runs inside the run container.
import { posix } from "node:path";
import { z } from "zod";
import { NonRetryableJobError } from "../../../../platform/errors/platform.error.js";
import { isRootDirectory } from "../../domain/root-directory.js";
import { SLITHER_OUTPUT_FILE } from "../../domain/sandbox-args.js";

// Names that would change how `chainops-stage` checks the compiler cache before the command runs.
const RESERVED_ENV = /^(?:HOME|PATH|XDG_CACHE_HOME|LD_.*|PYTHON.*)$/;

const commandSchema = z
  .object({
    command: z
      .string()
      .min(1)
      .max(500)
      .regex(/^\P{Cc}+$/u),
    rootDirectory: z.string().refine(isRootDirectory),
    env: z.record(
      z
        .string()
        .regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}$/)
        .refine((name) => !RESERVED_ENV.test(name)),
      z.string().regex(/^[^\0]*$/),
    ),
  })
  .strict();

export type StageCommand = z.infer<typeof commandSchema>;

const fixed = {
  AttachStdin: false,
  AttachStdout: true,
  AttachStderr: true,
  Tty: false,
  Privileged: false,
  User: "runner",
} as const;

export function stageExecSpec(input: unknown) {
  const parsed = commandSchema.safeParse(input);
  if (!parsed.success) {
    throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid stage command");
  }
  const { command, rootDirectory, env } = parsed.data;
  return {
    ...fixed,
    WorkingDir: posix.join("/workspace", rootDirectory),
    // npm's default cache is in the small in-memory home folder.
    Env: [
      ...Object.entries(env).map(([name, value]) => `${name}=${value}`),
      "npm_config_cache=/workspace/.npm",
    ],
    Cmd: ["/usr/local/bin/chainops-stage", "/bin/sh", "-c", command],
  };
}

// The Slither command is fixed here (ADR-015 r2.3, ADR-026 r13.2; D2 of #207). Nothing from the
// repository or from M4 chooses a flag. Why each flag is there:
// --hardhat-ignore-compile  read the Build output, never compile again (no network in this stage)
// --config-file /dev/null   a repository slither.config.json would otherwise drop findings
// --show-ignored-findings   slither-disable comments in the source stay visible in the output
// --fail-pedantic           exit 255 when there is any finding, the code M4 maps
// --compile-force-framework hardhat  a foundry.toml in the repository must not change the framework
// --json-types detectors,console  keeps Slither's own "analyzed (N contracts ...)" line in the JSON,
//   so M4 can refuse a zero-contract run as a scan (D5 of #207; a forged empty build-info gave exit 0)
export const SLITHER_FLAGS = [
  "--hardhat-ignore-compile",
  "--config-file",
  "/dev/null",
  "--show-ignored-findings",
  "--fail-pedantic",
  "--compile-force-framework",
  "hardhat",
  "--json-types",
  "detectors,console",
] as const;

const workspacePathSchema = z
  .string()
  .max(400)
  .regex(/^\/workspace(?:\/[A-Za-z0-9._-]+)+$/)
  .refine((path) => !path.split("/").includes(".."));

const slitherSchema = z
  .object({
    rootDirectory: z.string().refine(isRootDirectory),
    jsonOutPath: z.string().regex(SLITHER_OUTPUT_FILE),
  })
  .strict();

function parseSlither(input: unknown) {
  const parsed = slitherSchema.safeParse(input);
  if (!parsed.success) {
    throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid Slither command");
  }
  // Slither runs from the project's root directory, as Build and Test do. From the repository root
  // it matched the project's build-info names against same-named files at the root and attributed
  // findings to the wrong file (or failed). The output file stays at the repository root, and M4
  // derives repository-relative paths from the absolute paths in the output (T-23).
  return {
    workingDir: posix.join("/workspace", parsed.data.rootDirectory).replace(/(?<=.)\/$/, ""),
    output: posix.join("/workspace", parsed.data.jsonOutPath),
  };
}

/** `chainops-stage slither . <fixed flags> --json <file>`: an argv, never a shell line, no env. */
export function slitherExecSpec(input: unknown) {
  const { workingDir, output } = parseSlither(input);
  return {
    ...fixed,
    WorkingDir: workingDir,
    Env: [],
    Cmd: ["/usr/local/bin/chainops-stage", "slither", ".", ...SLITHER_FLAGS, "--json", output],
  };
}

/** Removes a file already at the output path, so a planted file cannot pass as Slither's result. */
export function slitherOutputCleanupSpec(input: unknown) {
  const { output } = parseSlither(input);
  return { ...fixed, WorkingDir: "/", Env: [], Cmd: ["/bin/rm", "-f", "--", output] };
}

/**
 * Prints the real path of a workspace file. Docker's archive call follows a symlinked parent
 * folder, so the sandbox compares this with the path it asked for before it reads.
 */
export function workspaceRealpathExecSpec(path: unknown) {
  const parsed = workspacePathSchema.safeParse(path);
  if (!parsed.success) {
    throw new NonRetryableJobError("PLATFORM_VALIDATION_FAILED", "Invalid workspace path");
  }
  return {
    ...fixed,
    WorkingDir: "/",
    Env: [],
    Cmd: ["/usr/bin/realpath", "-e", "--", parsed.data],
  };
}

export function slitherVersionExecSpec() {
  return {
    ...fixed,
    WorkingDir: "/",
    Env: [],
    // Verify, not stage: a version query must not copy the compiler cache again (1.4 GB).
    Cmd: ["/usr/local/bin/chainops-verify-cache", "slither", "--version"],
  };
}

/** Removes what repository code left running between stages (ADR-015 rule 4.2). */
export function killExecSpec() {
  return { ...fixed, WorkingDir: "/", Env: [], Cmd: ["/bin/sh", "-c", "kill -KILL -1"] };
}

export type ExecSpec =
  | ReturnType<typeof stageExecSpec>
  | ReturnType<typeof killExecSpec>
  | ReturnType<typeof slitherExecSpec>
  | ReturnType<typeof slitherOutputCleanupSpec>
  | ReturnType<typeof workspaceRealpathExecSpec>
  | ReturnType<typeof slitherVersionExecSpec>;
